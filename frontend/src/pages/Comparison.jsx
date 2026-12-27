import { useEffect, useMemo, useState } from 'react';
import { SecondaryButton } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { ControllerComparison } from '../components/results/ControllerComparison';
import { MetricsTable } from '../components/results/MetricsTable';
import { PerformanceChart } from '../components/results/PerformanceChart';
import { useAuth } from '../hooks/useAuth';
import { simulationApi } from '../services/simulationApi';
import {
  COMPARISON_METRICS_SCHEMA,
  CONTROLLER_KEYS,
  CONTROLLER_META,
  buildComparisonCsv,
  buildRadarProfileData,
  computePercentDeltaVsBaseline,
  findBestControllerForMetric,
  formatSignedDelta,
  getBundlesForCondition,
  getScenarioComparisonSeries,
} from '../utils/comparisonFixtures';
import { formatNumber, formatScenarioLabel } from '../utils/formatters';

function triggerClientDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function Comparison() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [draftIntersection, setDraftIntersection] = useState('INT-001');
  const [draftScenario, setDraftScenario] = useState('medium');
  const [draftBundleId, setDraftBundleId] = useState('bundle-int001-medium-42');
  const [draftControllers, setDraftControllers] = useState([...CONTROLLER_KEYS]);

  const [activeIntersection, setActiveIntersection] = useState('INT-001');
  const [activeScenario, setActiveScenario] = useState('medium');
  const [activeBundleId, setActiveBundleId] = useState('bundle-int001-medium-42');
  const [activeControllers, setActiveControllers] = useState([...CONTROLLER_KEYS]);

  const [validationError, setValidationError] = useState('');
  const [exportFeedback, setExportFeedback] = useState('');
  const [livePhase5, setLivePhase5] = useState(null);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!isLive) return;
    let active = true;
    simulationApi
      .compareOptimization({ source: 'phase5' })
      .then((data) => {
        if (active) setLivePhase5(data);
      })
      .catch((err) => {
        if (active) {
          setApiError(err?.detail || err?.message || 'Unable to load Phase 5 benchmark comparison.');
        }
      });
    return () => {
      active = false;
    };
  }, [isLive]);

  const availableBundles = useMemo(
    () => getBundlesForCondition(draftIntersection, draftScenario),
    [draftIntersection, draftScenario]
  );

  const activeBundle = useMemo(() => {
    const bundles = getBundlesForCondition(activeIntersection, activeScenario);
    return bundles.find((b) => b.id === activeBundleId) || bundles[0];
  }, [activeBundleId, activeIntersection, activeScenario]);

  const handleIntersectionChange = (nextInt) => {
    setDraftIntersection(nextInt);
    const nextBundles = getBundlesForCondition(nextInt, draftScenario);
    setDraftBundleId(nextBundles[0].id);
    setValidationError('');
  };

  const handleScenarioChange = (nextScenario) => {
    setDraftScenario(nextScenario);
    const nextBundles = getBundlesForCondition(draftIntersection, nextScenario);
    setDraftBundleId(nextBundles[0].id);
    setValidationError('');
  };

  const handleToggleController = (ctrlKey) => {
    setDraftControllers((prev) => {
      if (prev.includes(ctrlKey)) {
        return prev.filter((k) => k !== ctrlKey);
      }
      return CONTROLLER_KEYS.filter((k) => prev.includes(k) || k === ctrlKey);
    });
    setValidationError('');
  };

  const handleCompare = () => {
    if (draftControllers.length < 2) {
      setValidationError(
        'Select at least two controllers under identical intersection and scenario conditions to run a valid comparison.'
      );
      return;
    }
    setValidationError('');
    setActiveIntersection(draftIntersection);
    setActiveScenario(draftScenario);
    setActiveBundleId(draftBundleId);
    setActiveControllers([...draftControllers]);
    setExportFeedback(
      `Updated comparison for ${draftIntersection} (${formatScenarioLabel(draftScenario)}) across ${draftControllers.length} controllers.`
    );
  };

  const activeSeries = useMemo(
    () =>
      activeControllers.map((key) => ({
        dataKey: key,
        name: CONTROLLER_META[key].label,
        color: CONTROLLER_META[key].color,
      })),
    [activeControllers]
  );

  // Build 4 individual comparison bar datasets (Section 3)
  const metricBarCharts = useMemo(() => {
    const chartSpecs = [
      {
        key: 'avgWaitingTime',
        title: 'Waiting Time Comparison',
        subtitle: 'Mean vehicle delay (s/veh · lower is better)',
        unit: 's',
        decimals: 1,
      },
      {
        key: 'avgQueueLength',
        title: 'Queue Length Comparison',
        subtitle: 'Average queued vehicles (veh · lower is better)',
        unit: 'veh',
        decimals: 1,
      },
      {
        key: 'throughput',
        title: 'Throughput Comparison',
        subtitle: 'Vehicles served per hour (veh/hr · higher is better)',
        unit: 'v/h',
        decimals: 0,
      },
      {
        key: 'avgTravelTime',
        title: 'Travel Time Comparison',
        subtitle: 'Mean corridor travel time (s · lower is better)',
        unit: 's',
        decimals: 1,
      },
    ];

    return chartSpecs.map((spec) => {
      const datum = { label: spec.title.replace(' Comparison', '') };
      activeControllers.forEach((ctrlKey) => {
        datum[ctrlKey] = activeBundle.metrics[ctrlKey][spec.key];
      });
      return {
        ...spec,
        data: [datum],
      };
    });
  }, [activeBundle, activeControllers]);

  // Radar & Cross-Scenario Data (Section 5)
  const radarData = useMemo(
    () => buildRadarProfileData(activeBundle.metrics, activeControllers),
    [activeBundle, activeControllers]
  );

  const scenarioComparisonData = useMemo(
    () => getScenarioComparisonSeries(activeBundle.intersectionId),
    [activeBundle.intersectionId]
  );

  // Per-controller wins & improvement summary (Section 6)
  const summaryByController = useMemo(() => {
    const wins = { fixed_time: [], ga: [], rl: [] };
    COMPARISON_METRICS_SCHEMA.forEach((metric) => {
      const best = findBestControllerForMetric(activeBundle.metrics, metric, activeControllers);
      if (best) {
        const baselineVal = activeBundle.metrics.fixed_time[metric.key];
        const delta = computePercentDeltaVsBaseline(best.value, baselineVal);
        wins[best.controllerKey].push({
          metricLabel: metric.label,
          deltaLabel:
            best.controllerKey === 'fixed_time' ? 'Baseline' : formatSignedDelta(delta),
        });
      }
    });
    return wins;
  }, [activeBundle, activeControllers]);

  // Section 7 Export handlers (frontend-only demo)
  const handleExportCsv = () => {
    const csv = buildComparisonCsv(activeBundle, activeControllers);
    const filename = `itsos_comparison_${activeBundle.intersectionId}_${activeBundle.scenario}_seed${activeBundle.seed}.csv`;
    triggerClientDownload(filename, csv, 'text/csv;charset=utf-8;');
    setExportFeedback(`Prepared illustrative CSV export: ${filename}`);
  };

  const handleDownloadReport = () => {
    const lines = [
      'ITSOS Controller Comparison Report (Illustrative Frontend Sample)',
      `Intersection: ${activeBundle.intersectionId}`,
      `Scenario: ${formatScenarioLabel(activeBundle.scenario)}`,
      `Random Seed: ${activeBundle.seed} | Duration: ${activeBundle.durationSec}s`,
      `Experiments: ${activeBundle.label}`,
      '',
      'Per-Metric Summary:',
      ...COMPARISON_METRICS_SCHEMA.map((metric) => {
        const best = findBestControllerForMetric(activeBundle.metrics, metric, activeControllers);
        const bestLabel = best ? CONTROLLER_META[best.controllerKey].label : 'N/A';
        return `- ${metric.tableLabel}: Strongest = ${bestLabel}`;
      }),
      '',
      'Note: Values are illustrative sample benchmarks prior to SUMO/TraCI backend evaluation.',
    ];
    const filename = `itsos_comparison_report_${activeBundle.intersectionId}_${activeBundle.scenario}.txt`;
    triggerClientDownload(filename, lines.join('\n'), 'text/plain;charset=utf-8;');
    setExportFeedback(`Prepared illustrative comparison report: ${filename}`);
  };

  const handlePrintComparison = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    setExportFeedback('Triggered browser print preview for the active controller comparison.');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header + SECTION 7: EXPORT INTERFACE */}
      <PageHeader
        title="Controller Comparison"
        description="Evaluate Fixed-Time, Genetic Algorithm, and Tabular Q-Learning RL controllers under identical intersection, scenario, and random seed conditions (FR-12, WP-06, VAL-05)."
        badge={<IllustrativeBadge label="Illustrative benchmarks" />}
        actions={
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <SecondaryButton icon="table_view" size="sm" onClick={handleExportCsv}>
              Export CSV
            </SecondaryButton>
            <SecondaryButton icon="download" size="sm" onClick={handleDownloadReport}>
              Download Report
            </SecondaryButton>
            <SecondaryButton icon="print" size="sm" onClick={handlePrintComparison}>
              Print Comparison
            </SecondaryButton>
          </div>
        }
      />

      {exportFeedback ? (
        <div
          role="status"
          className="bg-surface-container border border-primary/40 rounded-md px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-body-sm text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              info
            </span>
            <span>{exportFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportFeedback('')}
            aria-label="Dismiss notification"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      ) : null}

      {/* SECTION 1 & 2: CONTROLLER SELECTION + 5 PERFORMANCE OVERVIEW CARDS */}
      <ControllerComparison
        draftIntersection={draftIntersection}
        draftScenario={draftScenario}
        draftBundleId={draftBundleId}
        draftControllers={draftControllers}
        availableBundles={availableBundles}
        activeBundle={activeBundle}
        activeControllers={activeControllers}
        validationError={validationError}
        onIntersectionChange={handleIntersectionChange}
        onScenarioChange={handleScenarioChange}
        onBundleChange={setDraftBundleId}
        onToggleController={handleToggleController}
        onCompare={handleCompare}
      />

      {/* SECTION 3: 2x2 COMPARISON BAR CHARTS */}
      <section
        aria-label="Grouped Controller Comparison Charts"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        {metricBarCharts.map((chart) => (
          <PerformanceChart
            key={chart.key}
            title={chart.title}
            subtitle={chart.subtitle}
            type="bar"
            illustrative
            illustrativeLabel="Sample"
            data={chart.data}
            xKey="label"
            heightClass="h-44"
            ariaLabel={`${chart.title} bar chart`}
            valueFormatter={(val) =>
              chart.decimals === 0
                ? `${formatNumber(val)} ${chart.unit}`
                : `${Number(val).toFixed(chart.decimals)} ${chart.unit}`
            }
            series={activeSeries}
          />
        ))}
      </section>

      {/* SECTION 4: PERFORMANCE TABLE */}
      <MetricsTable bundle={activeBundle} activeControllers={activeControllers} />

      {/* SECTION 5: VISUAL ANALYSIS (Radar Profile + Scenario Comparison + % Improvements) */}
      <section
        aria-label="Visual Performance Analysis"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        <div className="lg:col-span-5 flex flex-col">
          <PerformanceChart
            title="Multi-Metric Radar Profile"
            subtitle="Normalized score (0–100 · outer ring indicates stronger performance)"
            type="radar"
            illustrative
            illustrativeLabel="Normalized sample"
            data={radarData}
            xKey="axis"
            yDomain={[0, 100]}
            heightClass="h-60"
            ariaLabel="Multi-metric radar profile comparing Fixed-Time, Genetic Algorithm, and Reinforcement Learning"
            valueFormatter={(val) => `${val}/100`}
            series={activeSeries}
            className="flex-1"
          />
        </div>

        <div className="lg:col-span-7 flex flex-col">
          <PerformanceChart
            title="Traffic Scenario Comparison"
            subtitle={`Average Waiting Time (s/veh) across all four SRS demand profiles on ${activeBundle.intersectionId}`}
            type="bar"
            illustrative
            illustrativeLabel="Cross-scenario sample"
            data={scenarioComparisonData}
            xKey="scenario"
            heightClass="h-60"
            ariaLabel="Traffic scenario waiting time comparison across low, medium, high, and rush hour"
            valueFormatter={(val) => `${Number(val).toFixed(1)} s`}
            series={activeSeries}
            className="flex-1"
          />
        </div>
      </section>

      {/* Percentage Improvement vs. Fixed-Time Baseline Strip */}
      <section
        aria-label="Percentage Improvement vs Fixed-Time Baseline"
        className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Percentage Improvement vs. Fixed-Time Baseline
            </h2>
            <IllustrativeBadge label="Sample delta" />
          </div>
          <span className="font-body text-body-sm text-outline">
            Negative wait/queue/travel = delay reduction; positive throughput/speed = flow gain
          </span>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {COMPARISON_METRICS_SCHEMA.map((metric) => {
            const base = activeBundle.metrics.fixed_time[metric.key];
            const gaDelta = computePercentDeltaVsBaseline(activeBundle.metrics.ga[metric.key], base);
            const rlDelta = computePercentDeltaVsBaseline(activeBundle.metrics.rl[metric.key], base);

            return (
              <article
                key={metric.key}
                className="rounded bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-2"
              >
                <span className="font-label text-label-sm text-on-surface-variant">
                  {metric.label}
                </span>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-primary">GA</span>
                  <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                    {activeControllers.includes('ga') ? formatSignedDelta(gaDelta) : 'Excluded'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-success">RL</span>
                  <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                    {activeControllers.includes('rl') ? formatSignedDelta(rlDelta) : 'Excluded'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: STRUCTURED COMPARISON SUMMARY */}
      <section
        aria-label="Structured Comparison Summary"
        className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Structured Comparison Summary
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Per-metric outcome breakdown for {activeBundle.intersectionId} ·{' '}
              {formatScenarioLabel(activeBundle.scenario)} (Seed {activeBundle.seed}). No single
              controller is assumed universally optimal across all traffic conditions.
            </p>
          </div>
          <IllustrativeBadge label="Illustrative analysis" />
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {activeControllers.map((ctrlKey) => {
            const meta = CONTROLLER_META[ctrlKey];
            const wins = summaryByController[ctrlKey] || [];
            return (
              <article
                key={ctrlKey}
                className="p-4 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone={meta.tone} label={meta.fullLabel} />
                  <span className="font-mono text-mono-sm text-outline">
                    {activeBundle.experimentIds[ctrlKey]}
                  </span>
                </div>

                {wins.length > 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
                    Strongest in this sample on{' '}
                    <span className="text-on-surface font-medium">
                      {wins.map((w) => `${w.metricLabel} (${w.deltaLabel})`).join(', ')}
                    </span>
                    .
                  </p>
                ) : ctrlKey === 'fixed_time' ? (
                  <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
                    Serves as the deterministic fixed-cycle reference baseline for quantifying
                    relative waiting-time, queue, and throughput changes under identical demand.
                  </p>
                ) : (
                  <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
                    Did not lead individual metrics in this illustrative bundle; evaluate across
                    additional seeds and demand regimes before drawing conclusions.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
