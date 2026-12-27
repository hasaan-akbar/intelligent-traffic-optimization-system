import crypto from 'node:crypto';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertReadableArtifact } from '../../utils/fileGuard.js';
import { parsePagination } from '../../utils/pagination.js';
import * as intersectionsRepo from '../intersections/intersections.repository.js';
import { defaultMlEngineService } from '../ml-engine/mlEngine.service.js';
import * as experimentsRepo from './experiments.repository.js';

function assertReadAccess(user, exp) {
  if (!exp) {
    throw ApiError.notFound('Experiment not found.', 'EXPERIMENT_NOT_FOUND');
  }
  const canViewAll = user.role === 'admin' || user.role === 'researcher';
  if (!canViewAll && Number(exp.user_id) !== Number(user.id)) {
    throw ApiError.forbidden('You do not have permission to access this experiment.', 'FORBIDDEN');
  }
}

function assertWriteAccess(user, exp) {
  if (!exp) {
    throw ApiError.notFound('Experiment not found.', 'EXPERIMENT_NOT_FOUND');
  }
  if (user.role !== 'admin' && Number(exp.user_id) !== Number(user.id)) {
    throw ApiError.forbidden('You do not have permission to modify this experiment.', 'FORBIDDEN');
  }
}

export function aggregateMetrics(seedMetrics = []) {
  if (!Array.isArray(seedMetrics) || seedMetrics.length === 0) return null;
  const n = seedMetrics.length;
  const avg = (key) => {
    const vals = seedMetrics.map((m) => m[key]).filter((v) => v !== null && v !== undefined);
    if (vals.length === 0) return null;
    return Number((vals.reduce((s, v) => s + Number(v), 0) / vals.length).toFixed(4));
  };
  return {
    seed_count: n,
    avg_waiting_time: avg('avg_waiting_time'),
    avg_queue_length: avg('avg_queue_length'),
    total_delay: avg('total_delay'),
    throughput: Math.round(avg('throughput') ?? 0),
    max_waiting_time: avg('max_waiting_time'),
    completion_rate: avg('completion_rate'),
    avg_travel_time: avg('avg_travel_time'),
    avg_speed_ms: avg('avg_speed_ms'),
    avg_speed_kmh: avg('avg_speed_kmh'),
  };
}

export async function listExperiments(user, query) {
  const { page, limit, offset, sortBy, sortDir, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['created_at', 'code', 'name', 'status'],
    defaultSortBy: 'created_at',
    defaultSortDir: 'desc',
  });

  const userIdFilter = user.role === 'admin' || user.role === 'researcher' ? null : user.id;
  const result = await experimentsRepo.listExperiments({
    userId: userIdFilter,
    limit,
    offset,
    sortBy,
    sortDir,
    search,
    controllerType: query.controller_type,
    scenario: query.scenario,
    status: query.status,
    intersectionId: query.intersection_id,
  });

  return { ...result, page, limit };
}

export async function createExperiment(user, payload) {
  const intersection = await intersectionsRepo.findByIdOrCode(payload.intersection_id);
  if (!intersection) {
    throw ApiError.notFound('Referenced intersection does not exist.', 'INTERSECTION_NOT_FOUND');
  }

  let sumoCfg = intersection.network_config_path;
  if (payload.sumo_cfg) {
    const resolved = assertReadableArtifact(payload.sumo_cfg);
    sumoCfg = path.relative(PATHS.projectRoot, resolved).replace(/\\/g, '/');
  }

  const code = `EXP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  return experimentsRepo.createExperiment({
    code,
    user_id: user.id,
    intersection_id: intersection.id,
    name: payload.name,
    description: payload.description ?? null,
    controller_type: payload.controller_type,
    scenario: payload.scenario,
    sumo_cfg: sumoCfg,
    seed: payload.seed ?? 42,
    seeds: payload.seeds ?? [payload.seed ?? 42],
    simulation_duration: payload.simulation_duration ?? 3600,
    controller_params: payload.controller_params ?? {},
  });
}

export async function getExperimentById(user, idOrCode) {
  const exp = await experimentsRepo.findByIdOrCode(idOrCode);
  assertReadAccess(user, exp);
  const bundle = await experimentsRepo.getExperimentResultsBundle(exp.id);
  return {
    ...exp,
    metrics: aggregateMetrics(bundle.metrics),
    seed_metrics: bundle.metrics,
    logs: bundle.logs,
  };
}

export async function updateExperiment(user, idOrCode, payload) {
  const existing = await experimentsRepo.findByIdOrCode(idOrCode);
  assertWriteAccess(user, existing);

  // Enforce SRS NFR-05: RUNNING and COMPLETED experiments preserve immutable provenance
  if (existing.status === 'RUNNING' || existing.status === 'COMPLETED') {
    throw ApiError.conflict(
      `Experiments in "${existing.status}" status are immutable and cannot be modified (SRS NFR-05).`,
      'EXPERIMENT_IMMUTABLE'
    );
  }

  const patch = { ...payload };
  if (payload.intersection_id !== undefined) {
    const intersection = await intersectionsRepo.findByIdOrCode(payload.intersection_id);
    if (!intersection) {
      throw ApiError.notFound('Referenced intersection does not exist.', 'INTERSECTION_NOT_FOUND');
    }
  }
  if (payload.sumo_cfg !== undefined) {
    const resolved = assertReadableArtifact(payload.sumo_cfg);
    patch.sumo_cfg = path.relative(PATHS.projectRoot, resolved).replace(/\\/g, '/');
  }

  return experimentsRepo.updateExperiment(existing.id, patch);
}

export async function deleteExperiment(user, idOrCode) {
  const existing = await experimentsRepo.findByIdOrCode(idOrCode);
  assertWriteAccess(user, existing);

  if (existing.status === 'RUNNING') {
    throw ApiError.conflict(
      'Cannot delete an experiment while it is RUNNING. Cancel the active job first.',
      'EXPERIMENT_RUNNING'
    );
  }

  await experimentsRepo.deleteExperiment(existing.id);
  return { deleted_id: existing.id, code: existing.code };
}

export async function getExperimentJobs(user, idOrCode) {
  const exp = await experimentsRepo.findByIdOrCode(idOrCode);
  assertReadAccess(user, exp);
  const jobs = await experimentsRepo.getExperimentJobs(exp.id);
  return { experiment_id: exp.id, code: exp.code, jobs };
}

export async function getExperimentResults(user, idOrCode) {
  const exp = await experimentsRepo.findByIdOrCode(idOrCode);
  assertReadAccess(user, exp);
  const bundle = await experimentsRepo.getExperimentResultsBundle(exp.id);
  return {
    experiment_id: exp.id,
    code: exp.code,
    controller_type: exp.controller_type,
    scenario: exp.scenario,
    status: exp.status,
    aggregate_metrics: aggregateMetrics(bundle.metrics),
    seed_metrics: bundle.metrics,
    ga_runs: bundle.ga_runs,
    rl_models: bundle.rl_models,
    logs: bundle.logs,
  };
}

export async function compareExperiments(user, { ids = null, intersectionId = null, scenario = null }) {
  const userIdFilter = user.role === 'admin' || user.role === 'researcher' ? null : user.id;
  const list = await experimentsRepo.findCompletedForComparison({
    ids,
    intersectionId,
    scenario,
    userId: userIdFilter,
  });

  if (list.length < 2) {
    throw ApiError.badRequest(
      'At least two COMPLETED experiments are required for comparison (VAL-05).',
      'MIN_TWO_EXPERIMENTS'
    );
  }

  const nonCompleted = list.find((e) => e.status !== 'COMPLETED');
  if (nonCompleted) {
    throw ApiError.badRequest(
      `Experiment ${nonCompleted.code} has status "${nonCompleted.status}". Only COMPLETED experiments can be compared (VAL-05).`,
      'INCOMPARABLE_EXPERIMENTS'
    );
  }

  const base = list[0];
  const mismatch = list.find(
    (e) => e.intersection_id !== base.intersection_id || e.scenario !== base.scenario
  );
  if (mismatch) {
    throw ApiError.badRequest(
      'Selected experiments use different intersections or traffic scenarios and cannot be directly compared (VAL-05).',
      'INCOMPARABLE_EXPERIMENTS'
    );
  }

  const enriched = await Promise.all(
    list.map(async (exp) => {
      const seedMetrics = await experimentsRepo.getExperimentMetrics(exp.id);
      return {
        id: exp.id,
        code: exp.code,
        name: exp.name,
        controller_type: exp.controller_type,
        scenario: exp.scenario,
        seed: exp.seed,
        metrics: aggregateMetrics(seedMetrics),
      };
    })
  );

  const withMetrics = enriched.filter((e) => e.metrics !== null);
  const bestByMetric = {};
  if (withMetrics.length > 0) {
    const lowerBetter = ['avg_waiting_time', 'avg_queue_length', 'total_delay', 'max_waiting_time'];
    const higherBetter = ['throughput', 'completion_rate'];

    for (const key of lowerBetter) {
      const sorted = [...withMetrics]
        .filter((e) => e.metrics[key] !== null)
        .sort((a, b) => a.metrics[key] - b.metrics[key]);
      if (sorted[0]) bestByMetric[key] = { experiment_code: sorted[0].code, controller_type: sorted[0].controller_type, value: sorted[0].metrics[key] };
    }
    for (const key of higherBetter) {
      const sorted = [...withMetrics]
        .filter((e) => e.metrics[key] !== null)
        .sort((a, b) => b.metrics[key] - a.metrics[key]);
      if (sorted[0]) bestByMetric[key] = { experiment_code: sorted[0].code, controller_type: sorted[0].controller_type, value: sorted[0].metrics[key] };
    }
  }

  return {
    comparable: true,
    intersection_id: base.intersection_id,
    intersection_code: base.intersection_code,
    scenario: base.scenario,
    experiments: enriched,
    best_by_metric: bestByMetric,
  };
}

export async function compareExperimentWithPeers(user, idOrCode) {
  const exp = await experimentsRepo.findByIdOrCode(idOrCode);
  assertReadAccess(user, exp);
  return compareExperiments(user, {
    intersectionId: exp.intersection_id,
    scenario: exp.scenario,
  });
}

export async function triggerExperimentRun(user, idOrCode, body = {}, mlService = defaultMlEngineService) {
  const exp = await experimentsRepo.findByIdOrCode(idOrCode);
  assertWriteAccess(user, exp);

  return mlService.submitControllerEvaluation(user, {
    experiment_id: exp.id,
    controller: exp.controller_type,
    scenario: exp.scenario,
    seeds: body.seeds || exp.seeds || [exp.seed],
    end_time: body.end_time || exp.simulation_duration,
    green_ns: body.green_ns,
    green_ew: body.green_ew,
    ga_plan_path: body.ga_plan_path || exp.controller_artifact,
    rl_policy_path: body.rl_policy_path || exp.controller_artifact,
  });
}
