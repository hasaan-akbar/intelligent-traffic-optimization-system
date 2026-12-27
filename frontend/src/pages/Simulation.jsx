import { PrimaryButton } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { FormField, getInputClasses } from '../components/common/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { IntersectionView } from '../components/simulation/IntersectionView';
import { LaneQueue } from '../components/simulation/LaneQueue';
import { SimulationControls } from '../components/simulation/SimulationControls';
import { TrafficLight } from '../components/simulation/TrafficLight';
import { useSimulation } from '../hooks/useSimulation';
import { formatDuration, formatNumber } from '../utils/formatters';
import {
  PREVIEW_STATE_OPTIONS,
  SIMULATION_CONTROLLERS,
  SIMULATION_INTERSECTIONS,
  SIMULATION_SCENARIOS,
  TRAFFIC_DENSITIES,
} from '../utils/simulationFixtures';

const STATUS_BADGE_CONFIG = {
  idle: { label: 'Idle · Not running', tone: 'neutral' },
  running: { label: 'Running · Illustrative preview', tone: 'success' },
  paused: { label: 'Paused · Preview halted', tone: 'warning' },
  completed: { label: 'Completed · Preview finished', tone: 'success' },
  failed: { label: 'Failed · Worker Error', tone: 'error' },
};

const LOG_LEVEL_CLASS = {
  INFO: 'text-primary',
  READY: 'text-warning',
  WARN: 'text-warning',
  ERROR: 'text-error',
};

export default function Simulation() {
  const {
    config,
    configErrors,
    status,
    speed,
    activePhase,
    tickCount,
    lanes,
    metrics,
    logs,
    isLive,
    liveError,
    activeJobId,
    updateConfig,
    setSpeed,
    startSimulation,
    pauseSimulation,
    resumeSimulation,
    stopSimulation,
    resetSimulation,
    setPreviewState,
  } = useSimulation();

  const statusMeta = STATUS_BADGE_CONFIG[status] || STATUS_BADGE_CONFIG.idle;

  const queueMap = {
    north: lanes.find((l) => l.approach === 'North')?.queue ?? 0,
    south: lanes.find((l) => l.approach === 'South')?.queue ?? 0,
    west: lanes.find((l) => l.approach === 'West')?.queue ?? 0,
    east: lanes.find((l) => l.approach === 'East')?.queue ?? 0,
  };

  const nsLight = activePhase === 'ns' ? 'green' : activePhase === 'ns_yellow' ? 'yellow' : 'red';
  const ewLight = activePhase === 'ew' ? 'green' : activePhase === 'ew_yellow' ? 'yellow' : 'red';

  const handleConfigSubmit = (event) => {
    event.preventDefault();
    startSimulation();
  };

  const telemetryCards = [
    {
      label: 'Simulation Time',
      value: `${formatDuration(metrics.elapsedSeconds)} / ${formatDuration(metrics.durationSeconds)}`,
    },
    { label: 'Total Vehicles', value: formatNumber(metrics.totalVehicles) },
    { label: 'Active Vehicles', value: formatNumber(metrics.activeVehicles) },
    { label: 'Avg. Wait Time', value: `${Number(metrics.avgWaitTime).toFixed(1)} s` },
    { label: 'Avg. Speed', value: `${Number(metrics.avgSpeed).toFixed(1)} km/h` },
    { label: 'Queue Length', value: `${formatNumber(metrics.queueLength)} veh` },
    { label: 'Throughput', value: `${formatNumber(metrics.throughput)} v/h` },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header + Preview State Switcher */}
      <PageHeader
        title="Traffic Simulation"
        description="Configure and monitor four-way SUMO + TraCI simulations. Demo playback below is a frontend-only illustrative preview; live SUMO execution connects via FastAPI."
        badge={<StatusBadge tone={statusMeta.tone} label={statusMeta.label} showDot />}
        actions={
          <div className="flex items-center gap-2">
            <label
              htmlFor="preview-state-select"
              className="font-label text-label-sm text-on-surface-variant"
            >
              Preview state:
            </label>
            <select
              id="preview-state-select"
              value={status}
              onChange={(event) => setPreviewState(event.target.value)}
              className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant font-label text-label-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            >
              {PREVIEW_STATE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Contextual State Banner */}
      {status === 'paused' ? (
        <div
          role="status"
          className="flex items-center gap-3 px-4 py-3 rounded-md border bg-warning-container/40 border-warning/40 text-on-warning-container"
        >
          <span className="material-symbols-outlined text-[20px] text-warning" aria-hidden="true">
            pause_circle
          </span>
          <span className="font-body text-body-md">
            Simulation preview paused at step {formatNumber(metrics.elapsedSeconds)}. Click Resume
            to continue illustrative stepping.
          </span>
        </div>
      ) : null}

      {status === 'completed' ? (
        <div
          role="status"
          className="flex items-center gap-3 px-4 py-3 rounded-md border bg-success-container/50 border-success/40 text-on-success-container"
        >
          <span className="material-symbols-outlined text-[20px] text-success" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-md">
            {isLive
              ? `SUMO / TraCI simulation completed (${formatNumber(metrics.durationSeconds)} s). Verified controller metrics are displayed below.`
              : `Illustrative simulation preview completed (${formatNumber(metrics.durationSeconds)} s). Summary metrics are displayed below for UI inspection.`}
          </span>
        </div>
      ) : null}

      {status === 'failed' ? (
        <ErrorMessage
          variant="banner"
          title={isLive ? 'Simulation execution failed' : 'Simulation worker error (Preview)'}
          message={
            isLive && liveError
              ? liveError
              : `Simulated TraCI failure for ${config.sumoConfig}. Retry or reset the configuration.`
          }
          onRetry={startSimulation}
          retryLabel="Retry simulation"
        />
      ) : null}

      {/* Primary Split: Configuration (4 cols) + Viewport & Controls (8 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION 1: SIMULATION CONFIGURATION */}
        <aside
          aria-label="Simulation Configuration"
          className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-outline-variant pb-3 flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Simulation Configuration
            </h2>
            <span className="font-mono text-mono-sm text-outline">SUMO / TraCI</span>
          </header>

          <form onSubmit={handleConfigSubmit} className="flex flex-col gap-4" noValidate>
            <FormField id="sim-name" label="Simulation Name" required error={configErrors.name}>
              <input
                id="sim-name"
                type="text"
                value={config.name}
                onChange={(e) => updateConfig({ name: e.target.value })}
                className={getInputClasses({ hasError: Boolean(configErrors.name), mono: true })}
              />
            </FormField>

            <FormField id="sim-intersection" label="Select Intersection">
              <select
                id="sim-intersection"
                value={config.intersectionId}
                onChange={(e) => updateConfig({ intersectionId: e.target.value })}
                className={getInputClasses({})}
              >
                {SIMULATION_INTERSECTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="sim-scenario" label="Traffic Scenario">
              <select
                id="sim-scenario"
                value={config.scenario}
                onChange={(e) => updateConfig({ scenario: e.target.value })}
                className={getInputClasses({})}
              >
                {SIMULATION_SCENARIOS.map((sc) => (
                  <option key={sc.value} value={sc.value}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </FormField>

            {/* Traffic Density Segmented Control */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Traffic Density</span>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Traffic density">
                {TRAFFIC_DENSITIES.map((d) => {
                  const isSelected = config.density === d.value;
                  return (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => updateConfig({ density: d.value })}
                      className={`px-2 py-2 rounded border font-label text-label-sm transition-colors duration-state-change ${
                        isSelected
                          ? 'bg-primary-container text-on-primary-container border-primary'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField
              id="sim-sumo-config"
              label="SUMO Configuration File"
              required
              error={configErrors.sumoConfig}
            >
              <input
                id="sim-sumo-config"
                type="text"
                value={config.sumoConfig}
                onChange={(e) => updateConfig({ sumoConfig: e.target.value })}
                className={getInputClasses({
                  hasError: Boolean(configErrors.sumoConfig),
                  mono: true,
                })}
              />
            </FormField>

            <FormField id="sim-controller" label="Controller Selection">
              <select
                id="sim-controller"
                value={config.controllerType}
                onChange={(e) => updateConfig({ controllerType: e.target.value })}
                className={getInputClasses({})}
              >
                {SIMULATION_CONTROLLERS.map((ctrl) => (
                  <option key={ctrl.value} value={ctrl.value}>
                    {ctrl.label}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                id="sim-duration"
                label="Duration (s)"
                error={configErrors.simulation_duration}
              >
                <input
                  id="sim-duration"
                  type="number"
                  min={60}
                  max={86400}
                  value={config.duration}
                  onChange={(e) => updateConfig({ duration: e.target.value })}
                  className={getInputClasses({
                    hasError: Boolean(configErrors.simulation_duration),
                    mono: true,
                  })}
                />
              </FormField>

              <FormField id="sim-seed" label="Random Seed" error={configErrors.seed}>
                <input
                  id="sim-seed"
                  type="number"
                  value={config.seed}
                  onChange={(e) => updateConfig({ seed: e.target.value })}
                  className={getInputClasses({
                    hasError: Boolean(configErrors.seed),
                    mono: true,
                  })}
                />
              </FormField>
            </div>

            <PrimaryButton type="submit" icon="play_arrow" className="w-full mt-1">
              Start Simulation
            </PrimaryButton>
          </form>
        </aside>

        {/* SECTION 2 & SECTION 3: INTERSECTION VISUALIZATION + CONTROLS */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <article className="bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col">
            <header className="px-5 py-3.5 border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  grid_view
                </span>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  SUMO 4-Way Intersection Viewport
                </h2>
              </div>
              <IllustrativeBadge label="Illustrative schematic preview" />
            </header>

            <IntersectionView
              mode="viewport"
              activePhase={activePhase}
              queues={queueMap}
              tickCount={tickCount}
              isRunning={status === 'running'}
              ariaLabel="SUMO four-way intersection simulation viewport showing lanes, vehicles, queues, signal indicators, and directional movement"
            />

            {/* Phase Signal Strip */}
            <div className="px-5 py-2.5 border-t border-outline-variant bg-surface-container flex flex-wrap items-center justify-between gap-3">
              <TrafficLight state={status === 'idle' ? 'red' : nsLight} label="North / South" />
              <TrafficLight state={status === 'idle' ? 'red' : ewLight} label="East / West" />
            </div>

            {/* SECTION 3: SIMULATION CONTROLS */}
            <SimulationControls
              status={status}
              speed={speed}
              onStart={startSimulation}
              onPause={pauseSimulation}
              onResume={resumeSimulation}
              onStop={stopSimulation}
              onReset={resetSimulation}
              onSpeedChange={setSpeed}
            />
          </article>
        </div>
      </section>

      {/* SECTION 4: LIVE SIMULATION METRICS (7 Metrics) */}
      <section
        aria-label="Simulation Telemetry Metrics"
        className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3"
      >
        {telemetryCards.map((item) => (
          <div
            key={item.label}
            className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1"
          >
            <span className="font-label text-label-sm text-on-surface-variant">{item.label}</span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {item.value}
            </span>
          </div>
        ))}
      </section>

      {/* SECTION 5 & SECTION 6: LANE MONITORING + EXECUTION LOGS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <LaneQueue lanes={lanes} />
        </div>

        <article className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col">
          <header className="px-5 py-3.5 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">Execution Logs</h2>
            <span className="font-mono text-mono-sm text-outline">Preview Log</span>
          </header>
          <div
            role="log"
            aria-live="polite"
            className="flex-1 p-4 bg-surface-container-lowest font-mono text-mono-sm text-on-surface-variant flex flex-col gap-2 overflow-y-auto max-h-64"
          >
            {logs.map((entry) => (
              <div key={entry.id} className="leading-relaxed">
                <span className="text-outline">[{entry.time}]</span>{' '}
                <span className={LOG_LEVEL_CLASS[entry.level] || 'text-primary'}>
                  {entry.level}
                </span>{' '}
                <span className="text-on-surface">{entry.message}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
