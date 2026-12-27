import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DangerButton, PrimaryButton } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { FormField, getInputClasses } from '../components/common/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { SearchInput } from '../components/common/SearchInput';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { PerformanceChart } from '../components/results/PerformanceChart';
import { useAuth } from '../hooks/useAuth';
import { experimentApi } from '../services/experimentApi';
import { reportApi } from '../services/reportApi';
import { formatControllerLabel, formatNumber, formatScenarioLabel } from '../utils/formatters';
import {
  INITIAL_REPORTS_FIXTURES,
  REPORT_CONTROLLERS,
  REPORT_DATE_RANGES,
  REPORT_DEFAULT_CONFIG,
  REPORT_EXPERIMENTS,
  REPORT_INTERSECTIONS,
  REPORT_SCENARIOS,
  REPORT_TYPES,
  buildReportSampleCsv,
} from '../utils/reportsFixtures';

const STATUS_TONE_MAP = {
  Completed: 'success',
  Generating: 'warning',
  Failed: 'error',
};

function triggerCsvDownload(filename, csvContent) {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function validateReportForm(config) {
  const errors = {};
  if (!String(config.reportName || '').trim()) {
    errors.reportName = 'Report name is required.';
  } else if (String(config.reportName).trim().length < 3) {
    errors.reportName = 'Report name must be at least 3 characters.';
  }
  if (!config.experimentId) {
    errors.experimentId = 'Select an experiment to link to this report.';
  }
  if (config.format !== 'PDF' && config.format !== 'CSV') {
    errors.format = 'Select either PDF or CSV format (FR-14).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function mapApiReport(row) {
  const typeObj = REPORT_TYPES.find((t) => t.value === row.report_type) || REPORT_TYPES[0];
  const createdDate = row.created_at ? String(row.created_at).slice(0, 10) : '—';
  const summary = row.summary_payload || {};
  return {
    dbId: row.id,
    id: row.code || String(row.id),
    name: row.name,
    reportType: row.report_type,
    reportTypeLabel: typeObj.label,
    experimentId: row.experiment_id ? String(row.experiment_id) : 'N/A',
    intersectionId: 'INT-001',
    scenario: 'balanced',
    controllerType: 'fixed_time',
    generatedDate: createdDate,
    generatedLabel: createdDate,
    recent: true,
    format: row.format,
    status: row.status,
    seed: 42,
    durationSec: 3600,
    executiveSummary: `Generated ${row.format} ${typeObj.label} (${row.code}) stored on the ITSOS backend.`,
    metrics: Array.isArray(summary.metrics)
      ? summary.metrics.map((m) => ({ label: m.label, value: String(m.value), unit: m.unit || '' }))
      : [],
    chartTitle: 'Report Metrics',
    chartSubtitle: `${row.code} · Live Backend Report`,
    chartData: [],
    tableRows: [],
    conclusion: `Verified backend ${row.format} artifact (${row.file_size_bytes || 0} bytes).`,
  };
}

export default function Reports() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [config, setConfig] = useState(REPORT_DEFAULT_CONFIG);
  const [errors, setErrors] = useState({});
  const [reports, setReports] = useState(() => (isLive ? [] : INITIAL_REPORTS_FIXTURES));
  const [liveExperiments, setLiveExperiments] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState(() =>
    isLive ? null : INITIAL_REPORTS_FIXTURES[0].id
  );

  // History filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');

  // Generation & action feedback state
  const [genState, setGenState] = useState(() =>
    isLive
      ? {
          status: 'idle',
          title: 'Live Reports Ready',
          detail: 'Select a completed experiment and format (PDF or CSV) to generate a backend report.',
        }
      : {
          status: 'success', // 'idle' | 'loading' | 'success' | 'error'
          title: 'Sample report preview ready',
          detail:
            'EXP-208 illustrative comparison metrics and chart are loaded in Report Preview below.',
        }
  );
  const [deleteTarget, setDeleteTarget] = useState(null);
  const genTimerRef = useRef(null);
  const counterRef = useRef(500);

  const loadLiveReports = useCallback(async () => {
    if (!isLive) return;
    try {
      const [rptData, expData] = await Promise.all([
        reportApi.listReports({ limit: 50 }),
        experimentApi.listExperiments({ limit: 50 }),
      ]);
      const mappedReports = (rptData?.items || []).map(mapApiReport);
      setReports(mappedReports);
      if (mappedReports.length > 0) {
        setSelectedReportId((prev) => prev || mappedReports[0].id);
      }
      const exps = expData?.items || [];
      setLiveExperiments(exps);
      if (exps.length > 0) {
        setConfig((prev) => ({
          ...prev,
          experimentId: String(exps[0].id),
        }));
      }
    } catch (err) {
      setGenState({
        status: 'error',
        title: 'Failed to load reports',
        detail: err?.detail || err?.message || 'Unable to fetch reports from the ITSOS backend.',
      });
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) loadLiveReports();
    return () => {
      if (genTimerRef.current) window.clearTimeout(genTimerRef.current);
    };
  }, [isLive, loadLiveReports]);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) || reports[0] || null,
    [reports, selectedReportId]
  );

  // Section 3 Summary Metrics
  const summaryStats = useMemo(() => {
    const total = reports.length;
    const recent = reports.filter((r) => r.recent).length;
    const completed = reports.filter((r) => r.status === 'Completed');
    const pdfReady = completed.filter((r) => r.format === 'PDF').length;
    const csvReady = completed.filter((r) => r.format === 'CSV').length;
    return {
      total,
      recent,
      available: completed.length,
      pdfReady,
      csvReady,
    };
  }, [reports]);

  // Filtered History
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (q) {
        const hitName = r.name.toLowerCase().includes(q);
        const hitExp = r.experimentId.toLowerCase().includes(q);
        const hitId = r.id.toLowerCase().includes(q);
        if (!hitName && !hitExp && !hitId) return false;
      }
      if (typeFilter !== 'all' && r.reportType !== typeFilter) return false;
      if (formatFilter !== 'all' && r.format !== formatFilter) return false;
      return true;
    });
  }, [formatFilter, reports, searchQuery, typeFilter]);

  const handleFieldChange = (field, value) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handleGenerateReport = async () => {
    const check = validateReportForm(config);
    setErrors(check.errors);
    if (!check.valid) {
      setGenState({
        status: 'error',
        title: 'Report configuration incomplete',
        detail: 'Fix the highlighted fields before generating a sample report.',
      });
      return;
    }

    if (isLive) {
      if (genState.status === 'loading') return;
      setGenState({
        status: 'loading',
        title: `Generating ${config.format} report…`,
        detail: `Requesting backend ${config.format} generation for "${config.reportName.trim()}".`,
      });
      try {
        const numericExpId = /^\d+$/.test(String(config.experimentId))
          ? Number(config.experimentId)
          : liveExperiments.find((e) => e.code === config.experimentId)?.id;
        const created = await reportApi.generateReport({
          name: config.reportName.trim(),
          report_type: config.reportType === 'comparison' ? 'controller_comparison' : config.reportType === 'ga' ? 'ga_optimization' : config.reportType === 'rl' ? 'rl_training' : 'simulation',
          format: config.format,
          experiment_id: numericExpId || undefined,
        });
        const mapped = mapApiReport(created);
        setReports((prev) => [mapped, ...prev]);
        setSelectedReportId(mapped.id);
        setGenState({
          status: 'success',
          title: `Report generated (${mapped.id})`,
          detail: `"${mapped.name}" (${mapped.format}) persisted on backend and ready for download.`,
        });
      } catch (err) {
        setGenState({
          status: 'error',
          title: 'Report generation failed',
          detail: err?.detail || err?.message || 'Unable to generate report on backend.',
        });
      }
      return;
    }

    if (genTimerRef.current) window.clearTimeout(genTimerRef.current);

    setGenState({
      status: 'loading',
      title: `Compiling sample ${config.format} report…`,
      detail: `Packaging illustrative metrics for ${config.experimentId} (${config.intersectionId} · ${formatScenarioLabel(config.scenario)}).`,
    });

    const nextSeq = counterRef.current;
    counterRef.current += 1;
    const typeObj = REPORT_TYPES.find((t) => t.value === config.reportType) || REPORT_TYPES[0];
    const newId = `RPT-2026-${nextSeq}`;

    const newReport = {
      id: newId,
      name: config.reportName.trim(),
      reportType: config.reportType,
      reportTypeLabel: typeObj.label,
      experimentId: config.experimentId,
      intersectionId: config.intersectionId,
      scenario: config.scenario,
      controllerType: config.controllerType,
      generatedDate: '2026-11-26',
      generatedLabel: 'Nov 26, 2026 · Just now',
      recent: true,
      format: config.format,
      status: 'Completed',
      seed: 42,
      durationSec: 3600,
      executiveSummary: `This illustrative ${typeObj.label.toLowerCase()} compiles sample evaluation telemetry for ${config.experimentId} on ${config.intersectionId} under ${formatScenarioLabel(config.scenario)} demand (${config.format} format).`,
      metrics: INITIAL_REPORTS_FIXTURES[0].metrics,
      chartTitle: 'Waiting Time Comparison (s/veh)',
      chartSubtitle: `${config.intersectionId} · ${formatScenarioLabel(config.scenario)} · Illustrative sample`,
      chartData: INITIAL_REPORTS_FIXTURES[0].chartData,
      tableRows: INITIAL_REPORTS_FIXTURES[0].tableRows,
      conclusion: `Sample ${typeObj.label.toLowerCase()} generated in frontend demo mode. Production PDF and Pandas CSV generation will run via FastAPI after backend integration.`,
    };

    genTimerRef.current = window.setTimeout(() => {
      setReports((prev) => [newReport, ...prev]);
      setSelectedReportId(newId);
      setGenState({
        status: 'success',
        title: `Sample report compiled (${newId})`,
        detail: `"${newReport.name}" (${newReport.format}) added to Report History and loaded in Report Preview.`,
      });
    }, 150);
  };

  const handleDownloadReport = async (report) => {
    if (!report || report.status !== 'Completed') return;
    if (isLive && report.dbId) {
      try {
        const downloaded = await reportApi.downloadReport(report.dbId);
        reportApi.triggerBrowserDownload(downloaded);
        setGenState({
          status: 'success',
          title: `Downloaded ${report.format} (${report.id})`,
          detail: `Downloaded verified backend file "${downloaded.filename}".`,
        });
      } catch (err) {
        setGenState({
          status: 'error',
          title: 'Download failed',
          detail: err?.detail || err?.message || 'Unable to download report file.',
        });
      }
      return;
    }
    if (report.format === 'CSV') {
      const csv = buildReportSampleCsv(report);
      const safeName = report.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const filename = `${report.id}_${safeName || 'sample_report'}.csv`;
      triggerCsvDownload(filename, csv);
      setGenState({
        status: 'success',
        title: `Downloaded sample CSV (${report.id})`,
        detail: `Exported client-side illustrative CSV file "${filename}".`,
      });
    } else {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
      setGenState({
        status: 'success',
        title: `Opened Print-to-PDF preview (${report.id})`,
        detail:
          'Triggered browser print dialog for PDF export preview. Server-side PDF rendering integrates in the backend phase.',
      });
    }
  };

  const handleRetryReport = (reportId) => {
    setReports((prev) =>
      prev.map((item) =>
        item.id === reportId
          ? {
              ...item,
              status: 'Completed',
              generatedLabel: 'Nov 26, 2026 · Retried',
              recent: true,
            }
          : item
      )
    );
    setSelectedReportId(reportId);
    setGenState({
      status: 'success',
      title: `Retried report ${reportId}`,
      detail: 'Sample report transitioned to Completed and is ready for preview or export.',
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    if (isLive && removed.dbId) {
      try {
        await reportApi.deleteReport(removed.dbId);
      } catch (err) {
        setGenState({
          status: 'error',
          title: 'Delete failed',
          detail: err?.detail || err?.message || 'Unable to delete report.',
        });
        setDeleteTarget(null);
        return;
      }
    }
    setReports((prev) => {
      const remaining = prev.filter((item) => item.id !== removed.id);
      if (selectedReportId === removed.id) {
        setSelectedReportId(remaining[0]?.id || null);
      }
      return remaining;
    });
    setDeleteTarget(null);
    setGenState({
      status: 'success',
      title: `Deleted report ${removed.id}`,
      detail: `Removed "${removed.name}" from the local frontend report history.`,
    });
  };

  const hasFilters = Boolean(searchQuery.trim()) || typeFilter !== 'all' || formatFilter !== 'all';

  return (
    <div className="flex flex-col gap-6">
      {/* SECTION 1: PAGE HEADER */}
      <PageHeader
        title="Reports & Analytics"
        description="Configure, preview, and export structured CSV summaries and PDF evaluation reports linked to saved ITSOS experiments (FR-14, WP-06, AT-09)."
        badge={<IllustrativeBadge label="Sample reports" />}
        actions={
          <PrimaryButton
            icon="post_add"
            onClick={handleGenerateReport}
            loading={genState.status === 'loading'}
          >
            Generate Report
          </PrimaryButton>
        }
      />

      {/* SECTION 3: SUMMARY CARDS */}
      <section
        aria-label="Report Overview"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch"
      >
        <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex items-start justify-between gap-3 h-full">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Total Reports</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summaryStats.total}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Linked to saved experiments
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              description
            </span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex items-start justify-between gap-3 h-full">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Recently Generated
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summaryStats.recent}
            </span>
            <span className="font-body text-body-sm text-success">Last 7 days</span>
          </div>
          <div className="w-10 h-10 rounded bg-success-container text-on-success-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              schedule
            </span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex items-start justify-between gap-3 h-full">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Available Downloads
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summaryStats.available}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {summaryStats.pdfReady} PDF · {summaryStats.csvReady} CSV ready
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              download_done
            </span>
          </div>
        </article>
      </section>

      {/* SECTION 2: REPORT CONFIGURATION */}
      <section
        aria-label="Report Configuration"
        className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-5"
      >
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-outline-variant">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-sm text-on-surface">Report Configuration</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Select an experiment, scope, and SRS output format (PDF or CSV) to compile a sample
              report.
            </p>
          </div>
        </header>

        <form
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleGenerateReport();
          }}
        >
          <FormField id="rpt-name" label="Report Name" required error={errors.reportName}>
            <input
              id="rpt-name"
              type="text"
              value={config.reportName}
              onChange={(e) => handleFieldChange('reportName', e.target.value)}
              placeholder="e.g., INT-001 Rush-Hour Comparison"
              className={getInputClasses(Boolean(errors.reportName))}
            />
          </FormField>

          <FormField id="rpt-type" label="Report Type">
            <select
              id="rpt-type"
              value={config.reportType}
              onChange={(e) => handleFieldChange('reportType', e.target.value)}
              className={getInputClasses(false)}
            >
              {REPORT_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="rpt-intersection" label="Intersection">
            <select
              id="rpt-intersection"
              value={config.intersectionId}
              onChange={(e) => handleFieldChange('intersectionId', e.target.value)}
              className={getInputClasses(false)}
            >
              {REPORT_INTERSECTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="rpt-scenario" label="Traffic Scenario">
            <select
              id="rpt-scenario"
              value={config.scenario}
              onChange={(e) => handleFieldChange('scenario', e.target.value)}
              className={getInputClasses(false)}
            >
              {REPORT_SCENARIOS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="rpt-controller" label="Controller Type">
            <select
              id="rpt-controller"
              value={config.controllerType}
              onChange={(e) => handleFieldChange('controllerType', e.target.value)}
              className={getInputClasses(false)}
            >
              {REPORT_CONTROLLERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="rpt-experiment" label="Experiment" required error={errors.experimentId}>
            <select
              id="rpt-experiment"
              value={config.experimentId}
              onChange={(e) => handleFieldChange('experimentId', e.target.value)}
              className={getInputClasses(Boolean(errors.experimentId))}
            >
              {REPORT_EXPERIMENTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="rpt-date-range" label="Date Range">
            <select
              id="rpt-date-range"
              value={config.dateRange}
              onChange={(e) => handleFieldChange('dateRange', e.target.value)}
              className={getInputClasses(false)}
            >
              {REPORT_DATE_RANGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Output Format</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Output Format">
              {['PDF', 'CSV'].map((fmt) => {
                const active = config.format === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleFieldChange('format', fmt)}
                    className={`px-3 py-2 rounded font-label text-label-md text-center transition-colors duration-state-change ${
                      active
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>
        </form>

        {/* Generation Progress / Success / Error Feedback Bar */}
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded bg-surface-container-low border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            genState.status === 'error'
              ? 'border-error/50'
              : genState.status === 'loading'
                ? 'border-primary/50'
                : 'border-outline-variant'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                genState.status === 'error'
                  ? 'text-error'
                  : genState.status === 'loading'
                    ? 'text-primary animate-spin'
                    : 'text-success'
              }`}
              aria-hidden="true"
            >
              {genState.status === 'error'
                ? 'error'
                : genState.status === 'loading'
                  ? 'sync'
                  : 'check_circle'}
            </span>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="font-label text-label-lg text-on-surface">{genState.title}</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {genState.detail}
              </span>
              {genState.status === 'loading' ? (
                <div className="w-full max-w-md h-2 rounded-full bg-surface-container-highest overflow-hidden mt-1">
                  <div className="h-full w-2/3 bg-primary-container rounded-full" />
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PrimaryButton
              icon="play_arrow"
              size="sm"
              loading={genState.status === 'loading'}
              onClick={handleGenerateReport}
            >
              Generate
            </PrimaryButton>
          </div>
        </div>
      </section>

      {/* SECTION 4: REPORT HISTORY */}
      <section
        aria-label="Report History"
        className="bg-surface-container border border-outline-variant rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-outline-variant bg-surface-container-low flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-headline-sm text-on-surface">Report History</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Saved sample reports linked to SUMO, Video Analysis, GA, and RL experiments.
              </p>
            </div>
            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
              Showing {filteredReports.length} of {reports.length} sample reports
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-full sm:w-60">
              <SearchInput
                id="rpt-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(typeof e === 'string' ? e : e?.target?.value ?? '')}
                placeholder="Search report name or experiment…"
                ariaLabel="Search reports"
              />
            </div>

            <select
              aria-label="Filter by report type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All report types</option>
              {REPORT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by output format"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All formats</option>
              <option value="PDF">PDF</option>
              <option value="CSV">CSV</option>
            </select>

            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('all');
                  setFormatFilter('all');
                }}
                className="px-2.5 py-2 rounded font-label text-label-sm text-primary hover:bg-surface-container-high"
              >
                Reset filters
              </button>
            ) : null}
          </div>
        </header>

        {filteredReports.length === 0 ? (
          <EmptyState
            icon="description"
            title="No reports match your filters"
            description="Adjust the search or filter selections, or generate a new sample report above."
            className="border-0 rounded-none"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant">
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant whitespace-nowrap"
                  >
                    Report Name
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant whitespace-nowrap"
                  >
                    Report Type
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant whitespace-nowrap"
                  >
                    Related Experiment
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant whitespace-nowrap"
                  >
                    Generation Date
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant whitespace-nowrap"
                  >
                    Format
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant whitespace-nowrap"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-on-surface-variant text-right whitespace-nowrap"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                {filteredReports.map((report) => {
                  const isSelected = selectedReport?.id === report.id;
                  const canDownload = report.status === 'Completed';

                  return (
                    <tr
                      key={report.id}
                      className={
                        isSelected
                          ? 'bg-surface-container-high/50'
                          : 'hover:bg-surface-container-high/30 transition-colors duration-state-change'
                      }
                    >
                      <td className="px-4 py-3 font-label text-label-md text-on-surface">
                        <div className="flex flex-col">
                          <span>{report.name}</span>
                          <span className="font-mono text-mono-sm text-outline">{report.id}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant whitespace-nowrap">
                        {report.reportTypeLabel}
                      </td>
                      <td className="px-4 py-3 font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap">
                        {report.experimentId}
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant tabular-nums whitespace-nowrap">
                        {report.generatedLabel}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-sm bg-surface-container-high border border-outline-variant font-mono text-mono-sm text-on-surface">
                          {report.format}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge
                          tone={STATUS_TONE_MAP[report.status] || 'neutral'}
                          label={report.status}
                        />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {report.status === 'Failed' ? (
                            <button
                              type="button"
                              onClick={() => handleRetryReport(report.id)}
                              aria-label={`Retry ${report.id}`}
                              className="px-2.5 py-1 rounded bg-surface-container-high text-warning border border-warning/40 hover:bg-surface-container-highest font-label text-label-sm"
                            >
                              Retry
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedReportId(report.id)}
                              aria-label={`Preview ${report.id}`}
                              className={`px-2.5 py-1 rounded font-label text-label-sm transition-colors duration-state-change ${
                                isSelected
                                  ? 'bg-primary-container text-on-primary-container'
                                  : 'bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-container-highest'
                              }`}
                            >
                              Preview
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={!canDownload}
                            onClick={() => handleDownloadReport(report)}
                            aria-label={`Download ${report.id}`}
                            title={
                              canDownload
                                ? `Download ${report.format}`
                                : 'Download available once completed'
                            }
                            className="p-1.5 rounded bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-container-highest disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              download
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(report)}
                            aria-label={`Delete ${report.id}`}
                            className="p-1.5 rounded bg-surface-container-high text-error border border-outline-variant hover:bg-error-container/30"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 5: REPORT PREVIEW */}
      <section
        aria-label="Report Preview"
        className="bg-surface-container border border-outline-variant rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
              preview
            </span>
            <h2 className="font-headline text-headline-sm text-on-surface">Report Preview</h2>
            {selectedReport ? (
              <span className="px-2 py-0.5 rounded-sm bg-surface-container-high border border-outline-variant font-mono text-mono-sm text-on-surface-variant">
                {selectedReport.id}
              </span>
            ) : null}
            <IllustrativeBadge label="Sample preview" />
          </div>

          {selectedReport ? (
            <div className="flex items-center gap-2">
              <PrimaryButton
                icon="download"
                size="sm"
                disabled={selectedReport.status !== 'Completed'}
                onClick={() => handleDownloadReport(selectedReport)}
              >
                Download {selectedReport.format}
              </PrimaryButton>
              <DangerButton
                icon="delete"
                size="sm"
                onClick={() => setDeleteTarget(selectedReport)}
              >
                Delete
              </DangerButton>
            </div>
          ) : null}
        </header>

        {!selectedReport ? (
          <EmptyState
            icon="description"
            title="No report selected"
            description="Generate a report or choose an entry from Report History to inspect its formatted document preview."
            className="border-0 rounded-none"
          />
        ) : (
          <div className="p-5 lg:p-8 bg-surface-container-lowest flex flex-col gap-6">
            {/* Branding + Report Title + Generation Date */}
            <div className="pb-5 border-b border-outline-variant flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    traffic
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                    ITSOS · Intelligent Traffic Signal Optimization System
                  </span>
                  <h3 className="font-headline text-headline-md text-on-surface">
                    {selectedReport.reportTypeLabel} — {selectedReport.name}
                  </h3>
                </div>
              </div>

              <div className="flex flex-col sm:items-end gap-0.5 shrink-0">
                <span className="font-label text-label-sm text-on-surface-variant">Generated</span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {selectedReport.generatedLabel}
                </span>
                <span className="font-body text-body-sm text-warning">Sample preview data</span>
              </div>
            </div>

            {/* Executive Summary & Configuration Details */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 flex flex-col gap-2">
                <h4 className="font-headline text-headline-sm text-on-surface">
                  Executive Summary
                </h4>
                <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                  {selectedReport.executiveSummary}
                </p>
              </div>

              <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-2">
                <h4 className="font-label text-label-md text-on-surface">Configuration Details</h4>
                <dl className="grid grid-cols-2 gap-y-1.5 text-body-sm">
                  <dt className="text-on-surface-variant">Experiment</dt>
                  <dd className="font-mono text-on-surface text-right tabular-nums">
                    {selectedReport.experimentId}
                  </dd>
                  <dt className="text-on-surface-variant">Intersection</dt>
                  <dd className="text-on-surface text-right">{selectedReport.intersectionId}</dd>
                  <dt className="text-on-surface-variant">Scenario</dt>
                  <dd className="text-on-surface text-right">
                    {formatScenarioLabel(selectedReport.scenario)}
                  </dd>
                  <dt className="text-on-surface-variant">Controller</dt>
                  <dd className="text-on-surface text-right">
                    {selectedReport.controllerType === 'all'
                      ? 'All (3-Way)'
                      : formatControllerLabel(selectedReport.controllerType)}
                  </dd>
                  <dt className="text-on-surface-variant">Duration / Seed</dt>
                  <dd className="font-mono text-on-surface text-right tabular-nums">
                    {formatNumber(selectedReport.durationSec)} s · #{selectedReport.seed}
                  </dd>
                </dl>
              </div>
            </div>

            {/* Performance Metrics Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {selectedReport.metrics.map((metric) => (
                <div
                  key={metric.label}
                  className="bg-surface-container border border-outline-variant rounded p-3.5 flex flex-col gap-0.5"
                >
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {metric.label}
                  </span>
                  <span className="font-headline text-headline-md text-on-surface tabular-nums">
                    {metric.value}
                  </span>
                  <span
                    className={`font-body text-body-sm ${
                      metric.tone === 'success'
                        ? 'text-success'
                        : metric.tone === 'warning'
                          ? 'text-warning'
                          : metric.tone === 'error'
                            ? 'text-error'
                            : 'text-primary'
                    }`}
                  >
                    {metric.delta}
                  </span>
                </div>
              ))}
            </div>

            {/* Embedded Chart & Summary Table */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              <PerformanceChart
                title={selectedReport.chartTitle}
                subtitle={selectedReport.chartSubtitle}
                type="bar"
                illustrative
                illustrativeLabel="Sample chart"
                data={selectedReport.chartData}
                xKey="label"
                heightClass="h-44"
                ariaLabel={`${selectedReport.name} performance chart`}
                valueFormatter={(val) => `${Number(val).toFixed(1)} s`}
                series={[
                  { dataKey: 'fixed_time', name: 'Fixed-Time', color: '#FBBF24' },
                  { dataKey: 'ga', name: 'Genetic Algorithm', color: '#2563EB' },
                  { dataKey: 'rl', name: 'Tabular Q-Learning', color: '#34D399' },
                ]}
              />

              <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
                  <h4 className="font-label text-label-md text-on-surface">
                    Controller Comparison Summary
                  </h4>
                  <span className="font-label text-label-sm text-outline">Sample table</span>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-body-sm">
                    <thead>
                      <tr className="bg-surface-container-low border-b border-outline-variant text-on-surface-variant font-label text-label-sm">
                        <th className="px-3.5 py-2.5">Metric</th>
                        <th className="px-3.5 py-2.5 text-warning">Fixed-Time</th>
                        <th className="px-3.5 py-2.5 text-primary">GA</th>
                        <th className="px-3.5 py-2.5 text-success">Q-Learning RL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-mono text-mono-sm tabular-nums">
                      {selectedReport.tableRows.map((row) => (
                        <tr key={row.metric}>
                          <td className="px-3.5 py-2.5 font-body text-on-surface">{row.metric}</td>
                          <td className="px-3.5 py-2.5 text-on-surface-variant">{row.fixed}</td>
                          <td
                            className={`px-3.5 py-2.5 ${
                              row.winner === 'ga' ? 'text-primary font-semibold' : 'text-on-surface'
                            }`}
                          >
                            {row.ga}
                          </td>
                          <td
                            className={`px-3.5 py-2.5 ${
                              row.winner === 'rl' ? 'text-success font-semibold' : 'text-on-surface'
                            }`}
                          >
                            {row.rl}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Conclusion */}
            <div className="pt-4 border-t border-outline-variant flex flex-col gap-1.5">
              <h4 className="font-headline text-headline-sm text-on-surface">Conclusion</h4>
              <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                {selectedReport.conclusion}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Delete Report Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete report?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.id} (${deleteTarget.name}) from the frontend report history?`
            : ''
        }
        confirmLabel="Delete Report"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
