import { IllustrativeBadge, StatusBadge } from '../common/StatusBadge';
import {
    COMPARISON_METRICS_SCHEMA,
    CONTROLLER_META,
    findBestControllerForMetric,
} from '../../utils/comparisonFixtures';
import { formatNumber } from '../../utils/formatters';

function formatCellValue(value, decimals) {
    if (decimals === 0) return formatNumber(value);
    return Number(value).toFixed(decimals);
}

export function MetricsTable({ bundle, activeControllers }) {
    return (
        <section
            aria-label="Controller Performance Matrix"
            className="bg-surface-container border border-outline-variant rounded-md overflow-hidden"
        >
            <header className="px-5 py-4 border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-headline-sm text-on-surface">Performance Matrix</h2>
                    <IllustrativeBadge label="Sample evaluation" />
                </div>
                <span className="font-mono text-mono-sm text-outline">
                    {bundle.intersectionId} · Seed {bundle.seed} · {bundle.experimentIds.fixed_time} /{' '}
                    {bundle.experimentIds.ga} / {bundle.experimentIds.rl}
                </span>
            </header>

            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-surface-container-low border-b border-outline-variant">
                        <tr>
                            <th
                                scope="col"
                                className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                            >
                                Performance Metric
                            </th>
                            <th
                                scope="col"
                                className="px-4 py-3 font-label text-label-md text-warning whitespace-nowrap"
                            >
                                Fixed-Time
                            </th>
                            <th
                                scope="col"
                                className="px-4 py-3 font-label text-label-md text-primary whitespace-nowrap"
                            >
                                Genetic Algorithm
                            </th>
                            <th
                                scope="col"
                                className="px-4 py-3 font-label text-label-md text-success whitespace-nowrap"
                            >
                                Reinforcement Learning
                            </th>
                            <th
                                scope="col"
                                className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                            >
                                Best Performing Controller
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                        {COMPARISON_METRICS_SCHEMA.map((metric) => {
                            const best = findBestControllerForMetric(bundle.metrics, metric, activeControllers);
                            const bestMeta = best ? CONTROLLER_META[best.controllerKey] : null;

                            const renderCell = (ctrlKey) => {
                                const included = activeControllers.includes(ctrlKey);
                                if (!included) {
                                    return (
                                        <td className="px-4 py-3 font-mono text-mono-sm text-outline/70">Excluded</td>
                                    );
                                }
                                const isBest = best?.controllerKey === ctrlKey;
                                const valueClass = isBest
                                    ? `${CONTROLLER_META[ctrlKey].textClass} font-semibold`
                                    : 'text-on-surface';

                                return (
                                    <td className={`px-4 py-3 font-mono text-mono-sm tabular-nums ${valueClass}`}>
                                        {formatCellValue(bundle.metrics[ctrlKey][metric.key], metric.decimals)}
                                    </td>
                                );
                            };

                            return (
                                <tr
                                    key={metric.key}
                                    className="hover:bg-surface-container-high transition-colors duration-state-change"
                                >
                                    <td className="px-4 py-3 font-body text-body-md text-on-surface">
                                        {metric.tableLabel}
                                    </td>
                                    {renderCell('fixed_time')}
                                    {renderCell('ga')}
                                    {renderCell('rl')}
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        {bestMeta ? (
                                            <StatusBadge tone={bestMeta.tone} label={bestMeta.label} />
                                        ) : (
                                            <span className="font-body text-body-sm text-outline">—</span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export default MetricsTable;

