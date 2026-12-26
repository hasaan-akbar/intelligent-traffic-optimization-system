import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_TIME_RANGES } from '../../utils/dashboardFixtures';
import { formatNumber } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { LoadingState } from '../common/Loader';
import { IllustrativeBadge } from '../common/StatusBadge';

function TrafficChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded bg-surface-container-high border border-outline-variant p-3 shadow-surface-popover flex flex-col gap-1.5">
      <span className="font-mono text-mono-sm text-on-surface">{label}</span>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-body-sm">
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            <span>{entry.name}</span>
          </span>
          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
            {entry.dataKey === 'vehicleCount'
              ? `${formatNumber(entry.value)} v/h`
              : entry.dataKey === 'avgWait'
                ? `${Number(entry.value).toFixed(1)} s`
                : `${entry.value}%`}
          </span>
        </div>
      ))}
    </div>
  );
}

export function TrafficChart({
  data = [],
  selectedRange = '6h',
  onRangeChange,
  ranges = CHART_TIME_RANGES,
  loading = false,
  illustrative = true,
}) {
  return (
    <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-5">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-4">
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">Traffic Overview</h2>
            {illustrative ? <IllustrativeBadge label="Illustrative sample" /> : null}
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            Vehicle volume, average waiting time, and corridor flow efficiency trends over time.
          </p>
        </div>

        {/* Legend & Time Window Tabs */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-4 font-label text-label-sm text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-primary-container" aria-hidden="true" />
              Vehicle Count
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-warning" aria-hidden="true" />
              Avg. Wait (s)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-success" aria-hidden="true" />
              Flow Trend (%)
            </span>
          </div>

          <div
            className="inline-flex rounded bg-surface-container-low border border-outline-variant p-0.5"
            role="group"
            aria-label="Chart time range"
          >
            {ranges.map((range) => {
              const isActive = selectedRange === range.value;
              return (
                <button
                  key={range.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onRangeChange && onRangeChange(range.value)}
                  className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {range.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {loading ? (
        <LoadingState label="Updating traffic analytics series…" rows={3} />
      ) : data.length === 0 ? (
        <EmptyState
          icon="show_chart"
          title="No traffic trend samples available"
          description="Select a different time window or run a SUMO simulation to populate traffic telemetry."
        />
      ) : (
        <div
          className="bg-surface-container-low border border-outline-variant rounded p-4"
          role="img"
          aria-label={`Traffic analytics line chart for ${selectedRange.toUpperCase()} window showing vehicle count, average waiting time, and flow trend`}
        >
          <div className="w-full h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#333C52" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="time"
                  stroke="#8D90A0"
                  tick={{ fill: '#A3ABC4', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={{ stroke: '#333C52' }}
                />
                <YAxis
                  yAxisId="vehicles"
                  stroke="#8D90A0"
                  tick={{ fill: '#8D90A0', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(val) => formatNumber(val)}
                />
                <YAxis
                  yAxisId="secondary"
                  orientation="right"
                  stroke="#8D90A0"
                  tick={{ fill: '#8D90A0', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                  domain={[0, 100]}
                />
                <Tooltip content={<TrafficChartTooltip />} />
                <Line
                  yAxisId="vehicles"
                  type="monotone"
                  dataKey="vehicleCount"
                  name="Vehicle Count"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#2563EB', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#B4C5FF' }}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="secondary"
                  type="monotone"
                  dataKey="flowTrend"
                  name="Flow Trend"
                  stroke="#34D399"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: '#34D399' }}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="secondary"
                  type="monotone"
                  dataKey="avgWait"
                  name="Avg. Wait (s)"
                  stroke="#FBBF24"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                  activeDot={{ r: 4, fill: '#FBBF24' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </article>
  );
}

export default TrafficChart;
