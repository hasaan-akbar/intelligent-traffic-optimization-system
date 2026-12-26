import { PrimaryButton } from '../common/Button';
import { ErrorMessage } from '../common/ErrorMessage';
import {
  COMPARISON_INTERSECTIONS,
  COMPARISON_METRICS_SCHEMA,
  COMPARISON_SCENARIOS,
  CONTROLLER_KEYS,
  CONTROLLER_META,
  computePercentDeltaVsBaseline,
  findBestControllerForMetric,
  formatSignedDelta,
} from '../../utils/comparisonFixtures';
import { formatNumber, formatScenarioLabel } from '../../utils/formatters';

function formatMetricDisplay(value, metric) {
  if (metric.decimals === 0) {
    return `${formatNumber(value)} ${metric.unit}`;
  }
  return `${Number(value).toFixed(metric.decimals)} ${metric.unit}`;
}

export function ControllerComparison({
  draftIntersection,
  draftScenario,
  draftBundleId,
  draftControllers,
  availableBundles,
  activeBundle,
  activeControllers,
  validationError,
  onIntersectionChange,
  onScenarioChange,
  onBundleChange,
  onToggleController,
  onCompare,
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* SECTION 1: COMPARISON CONFIGURATION */}
      <section
        aria-label="Comparison Configuration"
        className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="flex flex-col gap-1" htmlFor="cmp-intersection">
            <span className="font-label text-label-sm text-on-surface-variant">
              Select Intersection
            </span>
            <select
              id="cmp-intersection"
              value={draftIntersection}
              onChange={(e) => onIntersectionChange(e.target.value)}
              className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {COMPARISON_INTERSECTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1" htmlFor="cmp-scenario">
            <span className="font-label text-label-sm text-on-surface-variant">
              Traffic Scenario
            </span>
            <select
              id="cmp-scenario"
              value={draftScenario}
              onChange={(e) => onScenarioChange(e.target.value)}
              className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {COMPARISON_SCENARIOS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1" htmlFor="cmp-experiments">
            <span className="font-label text-label-sm text-on-surface-variant">
              Select Experiments
            </span>
            <select
              id="cmp-experiments"
              value={draftBundleId}
              onChange={(e) => onBundleChange(e.target.value)}
              className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {availableBundles.map((bundle) => (
                <option key={bundle.id} value={bundle.id}>
                  {bundle.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <PrimaryButton
              icon="compare_arrows"
              onClick={onCompare}
              className="w-full"
            >
              Compare
            </PrimaryButton>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant">
          <fieldset className="flex flex-wrap items-center gap-4 text-body-sm">
            <legend className="sr-only">Select Controllers</legend>
            {CONTROLLER_KEYS.map((key) => {
              const meta = CONTROLLER_META[key];
              const checked = draftControllers.includes(key);
              return (
                <label
                  key={key}
                  className="inline-flex items-center gap-2 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleController(key)}
                    className="rounded-sm bg-surface-container-low border-outline-variant text-primary-container focus:ring-primary"
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.color }}
                    aria-hidden="true"
                  />
                  <span className={`font-label text-label-md ${meta.textClass}`}>
                    {meta.label}
                  </span>
                </label>
              );
            })}
          </fieldset>

          <span className="font-mono text-mono-sm text-outline">
            Identical baseline: {activeBundle.intersectionId} ·{' '}
            {formatScenarioLabel(activeBundle.scenario)} · Seed {activeBundle.seed} ·{' '}
            {formatNumber(activeBundle.durationSec)} s
          </span>
        </div>

        {validationError ? (
          <ErrorMessage title="Comparability Requirement (VAL-05)" message={validationError} />
        ) : null}
      </section>

      {/* SECTION 2: PERFORMANCE OVERVIEW (5 METRICS) */}
      <section
        aria-label="Performance Overview"
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4"
      >
        {COMPARISON_METRICS_SCHEMA.map((metric) => {
          const best = findBestControllerForMetric(
            activeBundle.metrics,
            metric,
            activeControllers
          );
          const bestMeta = best ? CONTROLLER_META[best.controllerKey] : null;
          const baselineVal = activeBundle.metrics.fixed_time[metric.key];
          const delta = best ? computePercentDeltaVsBaseline(best.value, baselineVal) : 0;

          const shortTag =
            best?.controllerKey === 'rl'
              ? 'RL'
              : best?.controllerKey === 'ga'
                ? 'GA'
                : 'Fixed-Time';

          const deltaLabel =
            best?.controllerKey === 'fixed_time'
              ? 'Baseline'
              : formatSignedDelta(delta);

          return (
            <article
              key={metric.key}
              className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1"
            >
              <span className="font-label text-label-sm text-on-surface-variant">
                {metric.label}
              </span>
              <span
                className={`font-headline text-headline-md tabular-nums ${
                  bestMeta ? bestMeta.textClass : 'text-on-surface'
                }`}
              >
                {best ? formatMetricDisplay(best.value, metric) : '—'}
              </span>
              <span className="font-body text-body-sm text-outline">
                {best ? `Strongest: ${shortTag} (${deltaLabel})` : 'No controllers selected'}
              </span>
            </article>
          );
        })}
      </section>
    </div>
  );
}

export default ControllerComparison;
