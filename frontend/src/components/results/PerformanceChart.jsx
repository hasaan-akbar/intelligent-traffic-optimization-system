import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../common/EmptyState';
import { IllustrativeBadge } from '../common/StatusBadge';

function ChartTooltip({ active, payload, label, valueFormatter }) {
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
            {valueFormatter ? valueFormatter(entry.value, entry.dataKey) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function PerformanceChart({
  title,
  subtitle,
  illustrative = true,
  illustrativeLabel = 'Illustrative curve',
  type = 'line',
  data = [],
  xKey = 'label',
  series = [],
  heightClass = 'h-52',
  yDomain,
  valueFormatter,
  emptyTitle = 'No performance data yet',
  emptyDescription = 'Run an optimization, training, or simulation preview to populate this chart.',
  ariaLabel,
  className = '',
}) {
  return (
    <article
      className={`bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4 ${className}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>
            {illustrative ? <IllustrativeBadge label={illustrativeLabel} /> : null}
          </div>
          {subtitle ? (
            <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>
          ) : null}
        </div>

        {series.length > 0 ? (
          <div className="flex flex-wrap items-center gap-4 font-label text-label-sm text-on-surface-variant">
            {series.map((s) => (
              <span key={s.dataKey} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                  aria-hidden="true"
                />
                <span>{s.name}</span>
              </span>
            ))}
          </div>
        ) : null}
      </header>

      {data.length === 0 ? (
        <EmptyState
          icon="show_chart"
          title={emptyTitle}
          description={emptyDescription}
          className="border-0 bg-surface-container-low"
        />
      ) : (
        <div
          className="bg-surface-container-low border border-outline-variant rounded p-4"
          role="img"
          aria-label={ariaLabel || `${title} chart`}
        >
          <div className={`w-full ${heightClass}`}>
            <ResponsiveContainer width="100%" height="100%">
              {type === 'radar' ? (
                <RadarChart data={data} outerRadius="74%">
                  <PolarGrid stroke="#333C52" />
                  <PolarAngleAxis
                    dataKey={xKey}
                    tick={{ fill: '#A3ABC4', fontSize: 11, fontFamily: 'Inter, sans-serif' }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={yDomain || [0, 100]}
                    tick={{ fill: '#8D90A0', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    axisLine={false}
                  />
                  <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
                  {series.map((s) => (
                    <Radar
                      key={s.dataKey}
                      name={s.name}
                      dataKey={s.dataKey}
                      stroke={s.color}
                      fill={s.color}
                      fillOpacity={0.18}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  ))}
                </RadarChart>
              ) : type === 'bar' ? (
                <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 2 }}>
                  <CartesianGrid stroke="#333C52" strokeDasharray="4 4" vertical={false} />
                  <XAxis
                    dataKey={xKey}
                    stroke="#8D90A0"
                    tick={{ fill: '#A3ABC4', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="#8D90A0"
                    tick={{ fill: '#8D90A0', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                    domain={yDomain}
                  />
                  <Tooltip
                    content={<ChartTooltip valueFormatter={valueFormatter} />}
                    cursor={{ fill: '#222A3D' }}
                  />
                  {series.map((s) => (
                    <Bar
                      key={s.dataKey}
                      dataKey={s.dataKey}
                      name={s.name}
                      fill={s.color}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              ) : (
                <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 2 }}>
                  <CartesianGrid stroke="#333C52" strokeDasharray="4 4" vertical={false} />
                  <XAxis
                    dataKey={xKey}
                    stroke="#8D90A0"
                    tick={{ fill: '#A3ABC4', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="#8D90A0"
                    tick={{ fill: '#8D90A0', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    domain={yDomain}
                  />
                  <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
                  {series.map((s) => (
                    <Line
                      key={s.dataKey}
                      type="monotone"
                      dataKey={s.dataKey}
                      name={s.name}
                      stroke={s.color}
                      strokeWidth={s.strokeWidth || 2.25}
                      strokeDasharray={s.dashed ? '5 3' : undefined}
                      dot={s.showDots ? { r: 3, fill: s.color, strokeWidth: 0 } : false}
                      activeDot={{ r: 4, fill: s.color }}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </article>
  );
}

export default PerformanceChart;
