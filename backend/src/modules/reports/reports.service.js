import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildCsv } from '../../utils/csvBuilder.js';
import { assertWritablePath } from '../../utils/fileGuard.js';
import { parsePagination } from '../../utils/pagination.js';
import { generatePdfReportFile } from '../../utils/pdfBuilder.js';
import * as experimentsService from '../experiments/experiments.service.js';
import * as videosService from '../videos/videos.service.js';
import * as reportsRepo from './reports.repository.js';

function assertReportAccess(user, rawReport) {
  if (!rawReport) {
    throw ApiError.notFound('Report not found.', 'REPORT_NOT_FOUND');
  }
  if (user.role !== 'admin' && Number(rawReport.user_id) !== Number(user.id)) {
    throw ApiError.forbidden('You do not have permission to access this report.', 'FORBIDDEN');
  }
}

async function gatherRealReportContent(user, payload) {
  const metadata = [
    { label: 'Report Type', value: payload.report_type },
    { label: 'Export Format', value: payload.format },
  ];
  const metrics = [];
  let table = null;
  let csvHeaders = ['metric', 'value', 'unit'];
  let csvRows = [];

  if (payload.report_type === 'video_analysis') {
    if (!payload.video_id) {
      throw ApiError.badRequest(
        'video_id is required for video_analysis reports.',
        'VIDEO_ID_REQUIRED'
      );
    }
    const video = await videosService.getVideoById(user, payload.video_id);
    metadata.push(
      { label: 'Video Code', value: video.code },
      { label: 'Filename', value: video.original_name },
      { label: 'Status', value: video.status }
    );
    const analysis = video.latest_analysis;
    if (analysis) {
      metrics.push(
        { label: 'Frames Processed', value: analysis.frames_processed, unit: 'frames' },
        { label: 'Avg Vehicles / Frame', value: analysis.avg_vehicles_per_frame, unit: 'veh' },
        { label: 'Traffic Level', value: analysis.traffic_level, unit: '' },
        { label: 'Unique Tracked Vehicles', value: analysis.unique_tracked_vehicles ?? 'N/A', unit: 'veh' }
      );
      csvRows = metrics.map((m) => [m.label, m.value, m.unit]);
    } else {
      csvRows = [['Status', video.status, '']];
    }
  } else if (payload.report_type === 'controller_comparison') {
    const comparison = await experimentsService.compareExperiments(user, {
      ids: payload.compare_experiment_ids || null,
    });
    metadata.push(
      { label: 'Intersection', value: comparison.intersection_code },
      { label: 'Scenario', value: comparison.scenario },
      { label: 'Compared Experiments', value: comparison.experiments.length }
    );
    csvHeaders = [
      'experiment_code',
      'controller_type',
      'scenario',
      'seed',
      'avg_waiting_time_s',
      'avg_queue_length_veh',
      'total_delay_s',
      'throughput_veh',
      'completion_rate',
    ];
    csvRows = comparison.experiments.map((e) => [
      e.code,
      e.controller_type,
      e.scenario,
      e.seed,
      e.metrics?.avg_waiting_time ?? '',
      e.metrics?.avg_queue_length ?? '',
      e.metrics?.total_delay ?? '',
      e.metrics?.throughput ?? '',
      e.metrics?.completion_rate ?? '',
    ]);
    table = {
      title: 'Controller Comparison Summary',
      headers: ['Code', 'Controller', 'Avg Wait (s)', 'Avg Queue', 'Throughput'],
      rows: comparison.experiments.map((e) => [
        e.code,
        e.controller_type,
        e.metrics?.avg_waiting_time ?? '—',
        e.metrics?.avg_queue_length ?? '—',
        e.metrics?.throughput ?? '—',
      ]),
    };
  } else {
    // simulation | ga_optimization | rl_training
    if (!payload.experiment_id) {
      throw ApiError.badRequest(
        `experiment_id is required for ${payload.report_type} reports.`,
        'EXPERIMENT_ID_REQUIRED'
      );
    }
    const exp = await experimentsService.getExperimentById(user, payload.experiment_id);
    metadata.push(
      { label: 'Experiment Code', value: exp.code },
      { label: 'Experiment Name', value: exp.name },
      { label: 'Intersection', value: `${exp.intersection_code} (${exp.intersection_name})` },
      { label: 'Controller', value: exp.controller_type },
      { label: 'Scenario', value: exp.scenario },
      { label: 'Random Seed', value: exp.seed },
      { label: 'Status', value: exp.status }
    );

    if (exp.metrics) {
      metrics.push(
        { label: 'Avg Waiting Time', value: exp.metrics.avg_waiting_time, unit: 's/veh' },
        { label: 'Avg Queue Length', value: exp.metrics.avg_queue_length, unit: 'veh' },
        { label: 'Total Delay', value: exp.metrics.total_delay, unit: 's' },
        { label: 'Throughput', value: exp.metrics.throughput, unit: 'veh' },
        { label: 'Max Waiting Time', value: exp.metrics.max_waiting_time, unit: 's' },
        { label: 'Completion Rate', value: exp.metrics.completion_rate, unit: 'fraction' }
      );
    }

    csvHeaders = [
      'seed',
      'avg_waiting_time_s',
      'avg_queue_length_veh',
      'total_delay_s',
      'throughput_veh',
      'max_waiting_time_s',
      'completion_rate',
    ];
    csvRows = (exp.seed_metrics || []).map((m) => [
      m.seed,
      m.avg_waiting_time,
      m.avg_queue_length,
      m.total_delay,
      m.throughput,
      m.max_waiting_time,
      m.completion_rate,
    ]);
    if (csvRows.length === 0) {
      csvHeaders = ['experiment_code', 'controller_type', 'scenario', 'seed', 'status'];
      csvRows = [[exp.code, exp.controller_type, exp.scenario, exp.seed, exp.status]];
    }
    table = {
      title: 'Seed-Level Simulation Metrics',
      headers: csvHeaders,
      rows: csvRows,
    };
  }

  return { metadata, metrics, table, csvHeaders, csvRows };
}

export async function listReports(user, query) {
  const { page, limit, offset, search } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const result = await reportsRepo.listReports({
    userId: user.role === 'admin' ? null : user.id,
    limit,
    offset,
    search,
    reportType: query.report_type || null,
    format: query.format || null,
    status: query.status || null,
  });
  return { ...result, page, limit };
}

export async function generateReport(user, payload) {
  // Gather & validate real data BEFORE creating DB record or writing file
  const content = await gatherRealReportContent(user, payload);

  const code = `RPT-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const reportId = await reportsRepo.createReportRecord({
    code,
    userId: user.id,
    experimentId: payload.experiment_id ?? null,
    videoId: payload.video_id ?? null,
    name: payload.name,
    reportType: payload.report_type,
    format: payload.format,
  });

  const ext = payload.format === 'PDF' ? 'pdf' : 'csv';
  const targetAbsPath = assertWritablePath(
    path.join(PATHS.reportsDir, `${code}_${crypto.randomUUID().slice(0, 8)}.${ext}`)
  );

  try {
    await fs.mkdir(PATHS.reportsDir, { recursive: true });
    const generatedAt = new Date().toISOString();

    if (payload.format === 'CSV') {
      const csvText = buildCsv(content.csvHeaders, content.csvRows);
      await fs.writeFile(targetAbsPath, csvText, 'utf8');
    } else {
      await generatePdfReportFile(targetAbsPath, {
        title: payload.name,
        reportCode: code,
        reportType: payload.report_type,
        generatedAt,
        metadata: content.metadata,
        metrics: content.metrics,
        table: content.table,
      });
    }

    const stat = await fs.stat(targetAbsPath);
    if (stat.size <= 0) {
      throw new Error('Generated report file is empty');
    }

    const relPath = path.relative(PATHS.projectRoot, targetAbsPath).replace(/\\/g, '/');
    return await reportsRepo.markReportCompleted(reportId, {
      filePath: relPath,
      fileSizeBytes: stat.size,
      summaryPayload: {
        metadata: content.metadata,
        metrics: content.metrics,
        generated_at: generatedAt,
      },
    });
  } catch (err) {
    await fs.rm(targetAbsPath, { force: true }).catch(() => {});
    await reportsRepo.markReportFailed(reportId, err.message);
    throw new ApiError(500, 'Failed to generate report file.', 'REPORT_GENERATION_FAILED');
  }
}

export async function getReportById(user, idOrCode) {
  const raw = await reportsRepo.findByIdOrCodeRaw(idOrCode);
  assertReportAccess(user, raw);
  return reportsRepo.normalizeReportRow(raw);
}

export async function resolveReportDownload(user, idOrCode) {
  const raw = await reportsRepo.findByIdOrCodeRaw(idOrCode);
  assertReportAccess(user, raw);

  if (raw.status !== 'Completed' || !raw.file_path) {
    throw ApiError.badRequest('Report is not ready for download.', 'REPORT_NOT_READY');
  }

  const absPath = assertWritablePath(path.resolve(PATHS.projectRoot, raw.file_path));
  try {
    await fs.access(absPath);
  } catch {
    throw ApiError.notFound('Generated report file is missing from storage.', 'REPORT_FILE_MISSING');
  }

  const safeSlug = raw.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60);
  const ext = raw.format === 'PDF' ? 'pdf' : 'csv';
  const contentType = raw.format === 'PDF' ? 'application/pdf' : 'text/csv; charset=utf-8';
  const downloadFilename = `${raw.code}_${safeSlug || 'report'}.${ext}`;

  return { absPath, contentType, downloadFilename };
}

export async function deleteReport(user, idOrCode) {
  const raw = await reportsRepo.findByIdOrCodeRaw(idOrCode);
  assertReportAccess(user, raw);

  await reportsRepo.deleteReport(raw.id);

  if (raw.file_path) {
    try {
      const absPath = assertWritablePath(path.resolve(PATHS.projectRoot, raw.file_path));
      await fs.rm(absPath, { force: true });
    } catch {
      // ignore if already removed
    }
  }

  return { deleted_id: Number(raw.id), code: raw.code };
}
