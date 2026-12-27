import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DangerButton, PrimaryButton, SecondaryButton } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { FormField, getInputClasses } from '../components/common/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { PerformanceChart } from '../components/results/PerformanceChart';
import { useAuth } from '../hooks/useAuth';
import { simulationApi } from '../services/simulationApi';
import { formatNumber } from '../utils/formatters';
import {
  GA_CONVERGENCE_SAMPLE,
  GA_DEFAULT_CONFIG,
  GA_DEFAULT_METRICS,
  GA_DEFAULT_TIMING_PLAN,
  GA_FITNESS_FUNCTIONS,
  GA_HISTORY_FIXTURES,
  GA_INTERSECTIONS,
  GA_PREVIEW_STATES,
  GA_SCENARIOS,
  GA_SELECTION_STRATEGIES,
} from '../utils/gaFixtures';
import { validateGAParams, VALIDATION_DEFAULTS } from '../utils/validation';

const STATUS_BADGE_MAP = {
  idle: { label: 'Idle · Ready to evolve', tone: 'neutral', execText: 'Idle' },
  running: { label: 'Running · Illustrative evolution', tone: 'success', execText: 'Running (Sample)' },
  paused: { label: 'Paused · Demo halted', tone: 'warning', execText: 'Paused' },
  completed: { label: 'Completed · Illustrative plan', tone: 'success', execText: 'Completed (Sample)' },
  failed: { label: 'Failed · Worker Error', tone: 'error', execText: 'Failed' },
};

function validateGaForm(config) {
  const errors = {};
  if (!String(config.name || '').trim()) {
    errors.name = 'Optimization name is required.';
  }

  const gaCheck = validateGAParams({
    population_size: Number(config.populationSize),
    generations: Number(config.generations),
    mutation_rate: Number(config.mutationRate),
    crossover_rate: Number(config.crossoverRate),
  });

  if (gaCheck.errors.population_size) errors.populationSize = gaCheck.errors.population_size;
  if (gaCheck.errors.generations) errors.generations = gaCheck.errors.generations;
  if (gaCheck.errors.mutation_rate) errors.mutationRate = gaCheck.errors.mutation_rate;
  if (gaCheck.errors.crossover_rate) errors.crossoverRate = gaCheck.errors.crossover_rate;

  const duration = Number(config.simulationDuration);
  if (
    Number.isNaN(duration) ||
    duration < VALIDATION_DEFAULTS.minSimulationDuration ||
    duration > VALIDATION_DEFAULTS.maxSimulationDuration
  ) {
    errors.simulationDuration = `Simulation duration must be between ${VALIDATION_DEFAULTS.minSimulationDuration} and ${VALIDATION_DEFAULTS.maxSimulationDuration} seconds.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export default function GAOptimization() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [config, setConfig] = useState(GA_DEFAULT_CONFIG);
  const [formErrors, setFormErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | running | paused | completed | failed
  const [currentGeneration, setCurrentGeneration] = useState(0);
  const [timingPlan, setTimingPlan] = useState(GA_DEFAULT_TIMING_PLAN);
  const [metrics, setMetrics] = useState(GA_DEFAULT_METRICS);
  const [convergenceData, setConvergenceData] = useState(GA_CONVERGENCE_SAMPLE);
  const [activeRunLabel, setActiveRunLabel] = useState('');
  const [liveRuns, setLiveRuns] = useState([]);
  const [apiError, setApiError] = useState('');
  const [activeJobId, setActiveJobId] = useState(null);
  const pollRef = useRef(null);

  const loadLiveGaRuns = useCallback(async () => {
    if (!isLive) return;
    setApiError('');
    try {
      const data = await simulationApi.listGaRuns({ limit: 50 });
      const items = data?.items || [];
      setLiveRuns(items);
      if (items.length > 0) {
        const latest = items[0];
        setActiveRunLabel(`${latest.code} (${latest.is_pretrained_artifact ? 'Phase 5 Verified Artifact' : 'Experiment Run'})`);
        if (latest.best_g_ns && latest.best_g_ew) {
          setTimingPlan({
            ...GA_DEFAULT_TIMING_PLAN,
            nsGreen: Number(latest.best_g_ns),
            ewGreen: Number(latest.best_g_ew),
          });
        }
      }
    } catch (err) {
      setApiError(err?.detail || err?.message || 'Unable to load GA optimization runs.');
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) loadLiveGaRuns();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isLive, loadLiveGaRuns]);

  const totalGenerations = Math.max(1, Number(config.generations) || 50);

  // Isolated frontend-only demo timer when status === 'running' (disabled in live API mode)
  useEffect(() => {
    if (isLive || status !== 'running') return undefined;
    const timer = setInterval(() => {
      setCurrentGeneration((prev) => {
        const step = Math.max(1, Math.round(totalGenerations / 10));
        const next = prev + step;
        if (next >= totalGenerations) {
          setStatus('completed');
          return totalGenerations;
        }
        return next;
      });
    }, 900);
    return () => clearInterval(timer);
  }, [isLive, status, totalGenerations]);

  const progressPercent = useMemo(() => {
    if (status === 'idle') return 0;
    if (status === 'completed') return 100;
    return Math.min(100, Math.round((currentGeneration / totalGenerations) * 100));
  }, [status, currentGeneration, totalGenerations]);

  const displayedConvergence = useMemo(() => {
    if (status === 'idle') return convergenceData;
    const ratio = Math.max(0.2, currentGeneration / totalGenerations);
    const sliceCount = Math.max(2, Math.round(convergenceData.length * ratio));
    return convergenceData.slice(0, sliceCount);
  }, [status, currentGeneration, totalGenerations, convergenceData]);

  const latestPoint = displayedConvergence[displayedConvergence.length - 1];
  const bestFitnessDisplay =
    status === 'idle' ? '—' : latestPoint ? latestPoint.bestFitness.toFixed(2) : '—';
  const avgFitnessDisplay =
    status === 'idle' ? '—' : latestPoint ? latestPoint.avgFitness.toFixed(2) : '—';

  const totalCycle =
    timingPlan.nsGreen + timingPlan.yellow + timingPlan.allRed +
    timingPlan.ewGreen + timingPlan.yellow + timingPlan.allRed;

  const pct = (secs) => `${((secs / Math.max(1, totalCycle)) * 100).toFixed(1)}%`;

  const updateField = (key, value) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    if (formErrors[key]) {
      setFormErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleStart = async () => {
    const check = validateGaForm(config);
    setFormErrors(check.errors);
    if (!check.valid) return;

    if (isLive) {
      setApiError('');
      setStatus('running');
      try {
        const job = await simulationApi.submitGaOptimization({
          scenario: config.scenario || 'balanced',
          population_size: Number(config.populationSize) || 12,
          generations: Number(config.generations) || 10,
          mutation_rate: Number(config.mutationRate) || 0.15,
          crossover_rate: Number(config.crossoverRate) || 0.8,
          end_time: Number(config.simulationDuration) || 1200,
        });
        setActiveJobId(job.job_id);
        setActiveRunLabel(`Live Job ${job.job_id.slice(0, 8)} (${job.status})`);
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(async () => {
          try {
            const jobState = await simulationApi.getJob(job.job_id);
            if (jobState.status === 'COMPLETED') {
              clearInterval(pollRef.current);
              setStatus('completed');
              setCurrentGeneration(totalGenerations);
              await loadLiveGaRuns();
            } else if (jobState.status === 'FAILED' || jobState.status === 'CANCELLED') {
              clearInterval(pollRef.current);
              setStatus('failed');
              setApiError(jobState.error_message || `GA job ${jobState.status.toLowerCase()}.`);
            }
          } catch (pollErr) {
            clearInterval(pollRef.current);
            setStatus('failed');
            setApiError(pollErr?.detail || pollErr?.message || 'Failed to poll GA job status.');
          }
        }, 3000);
      } catch (err) {
        setStatus('failed');
        setApiError(err?.detail || err?.message || 'Unable to submit GA optimization job.');
      }
      return;
    }

    setActiveRunLabel('');
    setConvergenceData(GA_CONVERGENCE_SAMPLE);
    setTimingPlan(GA_DEFAULT_TIMING_PLAN);
    setMetrics(GA_DEFAULT_METRICS);
    setCurrentGeneration((prev) =>
      prev === 0 || prev >= totalGenerations || status === 'failed'
        ? Math.max(1, Math.round(totalGenerations * 0.64))
        : prev
    );
    setStatus('running');
  };

  const handlePause = () => {
    if (status !== 'running') return;
    setStatus('paused');
  };

  const handleResume = () => {
    if (status !== 'paused') return;
    setStatus('running');
  };

  const handleStop = async () => {
    if (isLive && activeJobId) {
      if (pollRef.current) clearInterval(pollRef.current);
      try {
        await simulationApi.cancelJob(activeJobId);
      } catch {
        // ignore
      }
      setStatus('idle');
      setActiveJobId(null);
      return;
    }
    if (status !== 'running' && status !== 'paused') return;
    setCurrentGeneration(totalGenerations);
    setStatus('completed');
  };

  const handleReset = () => {
    setStatus('idle');
    setCurrentGeneration(0);
    setActiveRunLabel('');
    setFormErrors({});
  };

  const handlePreviewStateChange = (nextState) => {
    setStatus(nextState);
    if (nextState === 'idle') {
      setCurrentGeneration(0);
    } else if (nextState === 'running' || nextState === 'paused') {
      setCurrentGeneration(Math.round(totalGenerations * 0.64));
    } else if (nextState === 'completed') {
      setCurrentGeneration(totalGenerations);
    } else if (nextState === 'failed') {
      setCurrentGeneration(Math.round(totalGenerations * 0.28));
    }
  };

  const handleViewHistoryResults = (run) => {
    setActiveRunLabel(run.name);
    setConfig((prev) => ({
      ...prev,
      name: run.name,
      populationSize: run.populationSize,
      generations: run.generations,
    }));
    setTimingPlan(run.timingPlan);
    setMetrics(run.metrics);
    setConvergenceData(run.convergence);
    if (run.status === 'FAILED') {
      setCurrentGeneration(Math.round(run.generations * 0.28));
      setStatus('failed');
    } else {
      setCurrentGeneration(run.generations);
      setStatus('completed');
    }
  };

  const statusMeta = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.idle;

  const historyColumns = [
    { key: 'name', label: 'Experiment Name', mono: true, cellClassName: 'text-primary text-mono-sm' },
    { key: 'populationSize', label: 'Population', mono: true },
    { key: 'generations', label: 'Generations', mono: true },
    {
      key: 'bestFitness',
      label: 'Best Fitness',
      mono: true,
      render: (row) =>
        row.bestFitness !== null ? (
          <span className="text-success font-medium">{row.bestFitness.toFixed(2)}</span>
        ) : (
          <span className="text-on-surface-variant">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge
          status={row.status}
          label={row.status === 'FAILED' ? 'Failed (Sample)' : 'Completed (Sample)'}
        />
      ),
    },
    { key: 'date', label: 'Date', mono: true, cellClassName: 'text-on-surface-variant text-mono-sm' },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleViewHistoryResults(row)}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          View Results
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header + Preview State Switcher */}
      <PageHeader
        title="Genetic Algorithm Optimization"
        description="Configure evolutionary search parameters to optimize permitted four-way signal green durations using fitness F = -(α·W̄ + β·Q̄). Demo playback is illustrative only — no Python GA or SUMO runs execute in the browser."
        badge={<StatusBadge tone={statusMeta.tone} label={statusMeta.label} showDot />}
        actions={
          <div className="flex items-center gap-2">
            <label
              htmlFor="ga-state-select"
              className="font-label text-label-sm text-on-surface-variant"
            >
              Preview state:
            </label>
            <select
              id="ga-state-select"
              value={status}
              onChange={(e) => handlePreviewStateChange(e.target.value)}
              className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant font-label text-label-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            >
              {GA_PREVIEW_STATES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Error Banner on Failed State */}
      {status === 'failed' ? (
        <ErrorMessage
          variant="banner"
          title="GA optimization worker error (Preview)"
          message={`Simulated SUMO candidate evaluation timeout during ${activeRunLabel || config.name}. Retry or adjust population/generation bounds.`}
          onRetry={handleStart}
          retryLabel="Retry optimization"
        />
      ) : null}

      {/* SECTION 2: OPTIMIZATION CONTROLS BAR */}
      <section
        aria-label="Optimization Controls"
        className="bg-surface-container border border-outline-variant rounded-md px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <PrimaryButton
            size="sm"
            icon="play_arrow"
            onClick={handleStart}
            disabled={status === 'running' || status === 'paused'}
          >
            Start Optimization
          </PrimaryButton>
          <SecondaryButton size="sm" icon="pause" onClick={handlePause} disabled={status !== 'running'}>
            Pause
          </SecondaryButton>
          <SecondaryButton
            size="sm"
            icon="play_circle"
            onClick={handleResume}
            disabled={status !== 'paused'}
          >
            Resume
          </SecondaryButton>
          <DangerButton
            size="sm"
            icon="stop"
            onClick={handleStop}
            disabled={status !== 'running' && status !== 'paused'}
          >
            Stop
          </DangerButton>
          <button
            type="button"
            onClick={handleReset}
            disabled={status === 'idle'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              restart_alt
            </span>
            <span>Reset</span>
          </button>
        </div>
        <span className="font-mono text-mono-sm text-outline">
          Configurable GA Pipeline · Illustrative Preview
        </span>
      </section>

      {/* SECTION 3: OPTIMIZATION PROGRESS (5 Cards) */}
      <section
        aria-label="Optimization Progress"
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4"
      >
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Current Generation
          </span>
          <span
            data-testid="ga-generation-display"
            className="font-mono text-headline-sm text-on-surface tabular-nums"
          >
            {currentGeneration} / {totalGenerations}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Best Fitness</span>
          <span
            data-testid="ga-best-fitness"
            className="font-mono text-headline-sm text-success tabular-nums"
          >
            {bestFitnessDisplay}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Average Fitness</span>
          <span
            data-testid="ga-avg-fitness"
            className="font-mono text-headline-sm text-on-surface tabular-nums"
          >
            {avgFitnessDisplay}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-variant">Progress</span>
            <span
              data-testid="ga-progress-pct"
              className="font-mono text-mono-sm text-primary tabular-nums"
            >
              {progressPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="GA optimization progress"
            className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden"
          >
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-primary-container transition-all duration-state-change"
            />
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Execution Status</span>
          <span data-testid="ga-exec-status" className="font-label text-label-lg text-on-surface">
            {statusMeta.execText}
          </span>
        </article>
      </section>

      {/* Primary Split: Configuration (4 cols) + Charts, Timing Plan & Metrics (8 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION 1: CONFIGURATION */}
        <aside
          aria-label="Optimization Configuration"
          className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-outline-variant pb-3 flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-sm text-on-surface">GA Parameters</h2>
            <p className="font-body text-body-sm text-outline">
              SRS-bounded defaults for evolutionary signal timing search
            </p>
          </header>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleStart();
            }}
            className="flex flex-col gap-3.5"
            noValidate
          >
            <FormField id="ga-name" label="Optimization Name" required error={formErrors.name}>
              <input
                id="ga-name"
                type="text"
                value={config.name}
                onChange={(e) => updateField('name', e.target.value)}
                className={getInputClasses({ hasError: Boolean(formErrors.name), mono: true })}
              />
            </FormField>

            <FormField id="ga-intersection" label="Select Intersection">
              <select
                id="ga-intersection"
                value={config.intersectionId}
                onChange={(e) => updateField('intersectionId', e.target.value)}
                className={getInputClasses({})}
              >
                {GA_INTERSECTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="ga-scenario" label="Traffic Scenario">
              <select
                id="ga-scenario"
                value={config.scenario}
                onChange={(e) => updateField('scenario', e.target.value)}
                className={getInputClasses({})}
              >
                {GA_SCENARIOS.map((sc) => (
                  <option key={sc.value} value={sc.value}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                id="ga-pop-size"
                label="Population Size"
                error={formErrors.populationSize}
              >
                <input
                  id="ga-pop-size"
                  type="number"
                  min={4}
                  max={500}
                  value={config.populationSize}
                  onChange={(e) => updateField('populationSize', e.target.value)}
                  className={getInputClasses({
                    hasError: Boolean(formErrors.populationSize),
                    mono: true,
                  })}
                />
              </FormField>

              <FormField
                id="ga-generations"
                label="Generations"
                error={formErrors.generations}
              >
                <input
                  id="ga-generations"
                  type="number"
                  min={1}
                  max={1000}
                  value={config.generations}
                  onChange={(e) => updateField('generations', e.target.value)}
                  className={getInputClasses({
                    hasError: Boolean(formErrors.generations),
                    mono: true,
                  })}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                id="ga-mutation"
                label="Mutation Rate"
                error={formErrors.mutationRate}
              >
                <input
                  id="ga-mutation"
                  type="number"
                  step="0.01"
                  min={0}
                  max={1}
                  value={config.mutationRate}
                  onChange={(e) => updateField('mutationRate', e.target.value)}
                  className={getInputClasses({
                    hasError: Boolean(formErrors.mutationRate),
                    mono: true,
                  })}
                />
              </FormField>

              <FormField
                id="ga-crossover"
                label="Crossover Rate"
                error={formErrors.crossoverRate}
              >
                <input
                  id="ga-crossover"
                  type="number"
                  step="0.01"
                  min={0}
                  max={1}
                  value={config.crossoverRate}
                  onChange={(e) => updateField('crossoverRate', e.target.value)}
                  className={getInputClasses({
                    hasError: Boolean(formErrors.crossoverRate),
                    mono: true,
                  })}
                />
              </FormField>
            </div>

            <FormField id="ga-selection" label="Selection Strategy">
              <select
                id="ga-selection"
                value={config.selectionStrategy}
                onChange={(e) => updateField('selectionStrategy', e.target.value)}
                className={getInputClasses({})}
              >
                {GA_SELECTION_STRATEGIES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="ga-fitness" label="Fitness Function">
              <select
                id="ga-fitness"
                value={config.fitnessFunction}
                onChange={(e) => updateField('fitnessFunction', e.target.value)}
                className={getInputClasses({})}
              >
                {GA_FITNESS_FUNCTIONS.map((fn) => (
                  <option key={fn.value} value={fn.value}>
                    {fn.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="ga-sim-duration"
              label="Simulation Duration (s)"
              error={formErrors.simulationDuration}
            >
              <input
                id="ga-sim-duration"
                type="number"
                min={60}
                max={86400}
                value={config.simulationDuration}
                onChange={(e) => updateField('simulationDuration', e.target.value)}
                className={getInputClasses({
                  hasError: Boolean(formErrors.simulationDuration),
                  mono: true,
                })}
              />
            </FormField>
          </form>
        </aside>

        {/* Right Column: Fitness Convergence + Signal Timing Plan + Performance Metrics */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* SECTION 4: FITNESS CONVERGENCE CHART */}
          <PerformanceChart
            title="Fitness Convergence"
            subtitle="Best fitness and average population fitness across generations — F = -(α·W̄ + β·Q̄) (higher is better)"
            illustrative
            illustrativeLabel="Illustrative curve"
            data={displayedConvergence}
            xKey="label"
            series={[
              { dataKey: 'bestFitness', name: 'Best Fitness', color: '#2563EB', showDots: true },
              {
                dataKey: 'avgFitness',
                name: 'Avg. Population Fitness',
                color: '#34D399',
                dashed: true,
              },
            ]}
            valueFormatter={(v) => Number(v).toFixed(2)}
            ariaLabel="Genetic algorithm best and average population fitness convergence chart"
          />

          {/* SECTION 5: BEST SIGNAL TIMING PLAN */}
          <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Best Signal Timing Plan
                  </h2>
                  <IllustrativeBadge label="Sample plan" />
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Illustrative evolved phase durations with fixed yellow &amp; all-red safety
                  clearance intervals (ISR-04)
                </p>
              </div>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                Cycle: {totalCycle} s
              </span>
            </header>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  N/S Green Duration
                </span>
                <span className="font-mono text-headline-sm text-success tabular-nums">
                  {timingPlan.nsGreen} s
                </span>
              </div>
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  E/W Green Duration
                </span>
                <span className="font-mono text-headline-sm text-success tabular-nums">
                  {timingPlan.ewGreen} s
                </span>
              </div>
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Yellow Duration
                </span>
                <span className="font-mono text-headline-sm text-warning tabular-nums">
                  {timingPlan.yellow} s
                </span>
              </div>
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  All-Red Duration
                </span>
                <span className="font-mono text-headline-sm text-error tabular-nums">
                  {timingPlan.allRed} s
                </span>
              </div>
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Total Cycle Duration
                </span>
                <span className="font-mono text-headline-sm text-primary tabular-nums">
                  {totalCycle} s
                </span>
              </div>
            </div>

            {/* Visual Proportional Signal Cycle Bar */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Signal Cycle Phase Sequence ({totalCycle} s)
              </span>
              <div
                role="img"
                aria-label={`Signal timing plan sequence: North-South Green ${timingPlan.nsGreen}s, Yellow ${timingPlan.yellow}s, All-Red ${timingPlan.allRed}s, East-West Green ${timingPlan.ewGreen}s, Yellow ${timingPlan.yellow}s, All-Red ${timingPlan.allRed}s`}
                className="w-full h-8 rounded overflow-hidden flex border border-outline-variant font-mono text-mono-sm"
              >
                <div
                  style={{ width: pct(timingPlan.nsGreen) }}
                  className="bg-success-container text-on-success-container flex items-center justify-center truncate px-1"
                >
                  N/S Green ({timingPlan.nsGreen}s)
                </div>
                <div
                  style={{ width: pct(timingPlan.yellow) }}
                  className="bg-warning-container text-on-warning-container flex items-center justify-center"
                  title={`Yellow (${timingPlan.yellow}s)`}
                >
                  Y
                </div>
                <div
                  style={{ width: pct(timingPlan.allRed) }}
                  className="bg-error-container text-on-error-container flex items-center justify-center"
                  title={`All-Red (${timingPlan.allRed}s)`}
                >
                  R
                </div>
                <div
                  style={{ width: pct(timingPlan.ewGreen) }}
                  className="bg-success-container text-on-success-container flex items-center justify-center truncate px-1 border-l border-outline-variant"
                >
                  E/W Green ({timingPlan.ewGreen}s)
                </div>
                <div
                  style={{ width: pct(timingPlan.yellow) }}
                  className="bg-warning-container text-on-warning-container flex items-center justify-center"
                  title={`Yellow (${timingPlan.yellow}s)`}
                >
                  Y
                </div>
                <div
                  style={{ width: pct(timingPlan.allRed) }}
                  className="bg-error-container text-on-error-container flex items-center justify-center"
                  title={`All-Red (${timingPlan.allRed}s)`}
                >
                  R
                </div>
              </div>
            </div>
          </article>

          {/* SECTION 6: PERFORMANCE METRICS (4 Cards) */}
          <section
            aria-label="Evaluated Performance Metrics"
            className="grid grid-cols-2 sm:grid-cols-4 gap-4"
          >
            <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Avg. Waiting Time
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {metrics.avgWaitingTime.toFixed(1)} s
              </span>
              <span className="font-body text-body-sm text-outline">Sample evaluation</span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Avg. Queue Length
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {metrics.avgQueueLength.toFixed(1)} veh
              </span>
              <span className="font-body text-body-sm text-outline">Sample evaluation</span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Vehicle Throughput
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {formatNumber(metrics.throughput)} v/h
              </span>
              <span className="font-body text-body-sm text-outline">Sample evaluation</span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Avg. Travel Time
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {metrics.avgTravelTime.toFixed(1)} s
              </span>
              <span className="font-body text-body-sm text-outline">Sample evaluation</span>
            </article>
          </section>
        </div>
      </section>

      {/* SECTION 7: OPTIMIZATION HISTORY */}
      <section aria-label="Optimization History">
        <DataTable
          title="Optimization History"
          subtitle="Illustrative runs"
          columns={historyColumns}
          data={GA_HISTORY_FIXTURES}
        />
      </section>
    </div>
  );
}
