import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SecondaryButton } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { MetricCard } from '../components/dashboard/MetricCard';
import { RecentExperiments } from '../components/dashboard/RecentExperiments';
import { TrafficChart } from '../components/dashboard/TrafficChart';
import { useAuth } from '../hooks/useAuth';
import { experimentApi } from '../services/experimentApi';
import {
  CONTROLLER_PERFORMANCE_BENCHMARKS,
  DASHBOARD_DATE_OPTIONS,
  DASHBOARD_KPIS_BY_RANGE,
  FEATURED_INTERSECTIONS,
  INTERSECTION_MONITORING_NODES,
  RECENT_ACTIVITY_FIXTURES,
  RECENT_EXPERIMENTS_FIXTURES,
  TRAFFIC_SERIES_BY_RANGE,
} from '../utils/dashboardFixtures';
import { formatControllerLabel, formatNumber } from '../utils/formatters';

const NODE_COLORS = {
  Normal: { fill: '#064E3B', stroke: '#34D399', text: '#A7F3D0' },
  Moderate: { fill: '#78350F', stroke: '#FBBF24', text: '#FDE68A' },
  Congested: { fill: '#7F1D1D', stroke: '#F87171', text: '#FECACA' },
};

const ACTIVITY_TONE = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
};

function ControllerBarTooltip({ active, payload, unit }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded bg-surface-container-high border border-outline-variant px-3 py-2 shadow-surface-popover">
      <p className="font-label text-label-sm text-on-surface">{item.payload.shortLabel}</p>
      <p className="font-mono text-mono-sm text-primary tabular-nums">
        {unit === 's' ? `${Number(item.value).toFixed(1)} s/veh` : `${formatNumber(item.value)} veh/hr`}
      </p>
    </div>
  );
}

function IntersectionMonitoringCard() {
  return (
    <article className="lg:col-span-7 h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Intersection Monitoring
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Schematic Corridor Topology (Non-Geographic · Illustrative)
          </p>
        </div>
        <div className="flex items-center gap-3 font-label text-label-sm">
          <span className="inline-flex items-center gap-1.5 text-success">
            <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
            Normal
          </span>
          <span className="inline-flex items-center gap-1.5 text-warning">
            <span className="w-2 h-2 rounded-full bg-warning" aria-hidden="true" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5 text-error">
            <span className="w-2 h-2 rounded-full bg-error" aria-hidden="true" />
            Congested
          </span>
        </div>
      </header>

      {/* Schematic Network Graph */}
      <div className="bg-surface-container-low border border-outline-variant rounded p-4">
        <svg
          viewBox="0 0 600 190"
          className="w-full h-44"
          role="img"
          aria-label="Schematic diagram of six connected traffic intersections and their congestion status"
        >
          <line x1="90" y1="55" x2="510" y2="55" stroke="#434655" strokeWidth="4" />
          <line x1="90" y1="140" x2="510" y2="140" stroke="#434655" strokeWidth="4" />
          <line x1="150" y1="20" x2="150" y2="175" stroke="#333C52" strokeWidth="3" />
          <line x1="300" y1="20" x2="300" y2="175" stroke="#333C52" strokeWidth="3" />
          <line x1="450" y1="20" x2="450" y2="175" stroke="#333C52" strokeWidth="3" />

          {INTERSECTION_MONITORING_NODES.map((node) => {
            const palette = NODE_COLORS[node.status] || NODE_COLORS.Normal;
            return (
              <g key={node.id}>
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r="14"
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth="2.5"
                />
                <text
                  x={node.cx}
                  y={node.cy + 4}
                  textAnchor="middle"
                  fill={palette.text}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                >
                  {node.shortId}
                </text>
                <text
                  x={node.cx}
                  y={node.labelY}
                  textAnchor="middle"
                  fill="#DAE2FD"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {FEATURED_INTERSECTIONS.map((item) => (
          <Link
            key={item.id}
            to="/intersections"
            className="p-3 rounded bg-surface-container-low border border-outline-variant hover:border-primary/60 flex items-center justify-between gap-2 transition-colors duration-state-change"
          >
            <div className="flex flex-col min-w-0">
              <span className="font-mono text-mono-sm text-primary">{item.id}</span>
              <span className="font-body text-body-sm text-on-surface truncate">{item.name}</span>
            </div>
            <StatusBadge
              status={item.status}
              label={item.status}
              tone={
                item.status === 'Congested'
                  ? 'error'
                  : item.status === 'Moderate'
                    ? 'warning'
                    : 'success'
              }
            />
          </Link>
        ))}
      </div>
    </article>
  );
}

function ControllerPerformanceCard({ benchmarks = [] }) {
  const bestController = useMemo(() => {
    if (benchmarks.length === 0) return null;
    return benchmarks.reduce((best, curr) =>
      curr.avgWaitingTime < best.avgWaitingTime ? curr : best
    );
  }, [benchmarks]);

  return (
    <article className="lg:col-span-5 h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-4">
      <header className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Controller Performance
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Fixed-Time vs. GA vs. Tabular Q-Learning (Illustrative)
          </p>
        </div>
        <IllustrativeBadge label="Sample" />
      </header>

      {/* Recharts Bar Chart 1: Average Waiting Time */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-md text-on-surface">
            Average Waiting Time (s/veh — lower is better)
          </span>
        </div>
        <div className="w-full h-32" role="img" aria-label="Bar chart comparing average waiting time across controllers">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={benchmarks}
              layout="vertical"
              margin={{ top: 2, right: 16, left: 0, bottom: 2 }}
            >
              <XAxis type="number" hide domain={[0, 40]} />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={96}
                tick={{ fill: '#A3ABC4', fontSize: 12, fontFamily: 'Inter, sans-serif' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ControllerBarTooltip unit="s" />} cursor={{ fill: '#222A3D' }} />
              <Bar dataKey="avgWaitingTime" radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false}>
                {benchmarks.map((entry) => (
                  <Cell key={entry.controller_type} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recharts Bar Chart 2: Corridor Throughput */}
      <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
        <span className="font-label text-label-md text-on-surface">
          Corridor Throughput (veh/hr — higher is better)
        </span>
        <div className="w-full h-32" role="img" aria-label="Bar chart comparing corridor throughput across controllers">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={benchmarks}
              layout="vertical"
              margin={{ top: 2, right: 16, left: 0, bottom: 2 }}
            >
              <XAxis type="number" hide domain={[0, 2200]} />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={96}
                tick={{ fill: '#A3ABC4', fontSize: 12, fontFamily: 'Inter, sans-serif' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ControllerBarTooltip unit="v/h" />} cursor={{ fill: '#222A3D' }} />
              <Bar dataKey="throughput" radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false}>
                {benchmarks.map((entry) => (
                  <Cell key={entry.controller_type} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {bestController ? (
        <footer className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2 text-body-sm">
          <span className="text-on-surface-variant">
            Best (Avg. Wait):{' '}
            <strong className="font-label text-on-surface">
              {formatControllerLabel(bestController.controller_type)}
            </strong>
          </span>
          <Link to="/comparison" className="font-label text-label-md text-primary hover:underline">
            Full comparison
          </Link>
        </footer>
      ) : null}
    </article>
  );
}

function RecentActivityCard({ activities = [] }) {
  return (
    <article className="lg:col-span-4 h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
        <h2 className="font-headline text-headline-sm text-on-surface">Recent Activity</h2>
        <span className="font-label text-label-sm text-outline">Sample log</span>
      </header>

      {activities.length === 0 ? (
        <EmptyState
          icon="history"
          title="No recent activity"
          description="System events from simulations, video analysis, and optimization jobs will appear here."
          className="border-0 bg-transparent p-2 my-auto"
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {activities.map((item) => (
            <li key={item.id} className="flex items-start gap-3">
              <span
                className={`w-8 h-8 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0 ${
                  ACTIVITY_TONE[item.tone] || ACTIVITY_TONE.primary
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {item.icon}
                </span>
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-label-md text-on-surface">{item.title}</span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  {item.detail}
                </span>
                <span className="font-mono text-mono-sm text-outline tabular-nums">
                  {item.timeAgo}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function Dashboard() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);
  const outletContext = useOutletContext() || {};
  const searchQuery = outletContext.searchQuery || '';
  const setSearchQuery = outletContext.setSearchQuery;

  const [dateRange, setDateRange] = useState('24h');
  const [chartRange, setChartRange] = useState('6h');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [liveOverview, setLiveOverview] = useState(null);
  const [liveError, setLiveError] = useState('');

  const fetchLiveDashboard = useCallback(async (selectedRange) => {
    if (!isLive) return;
    setIsRefreshing(true);
    setLiveError('');
    try {
      const data = await experimentApi.getDashboardOverview({
        range: selectedRange === '24h' ? '24h' : selectedRange === '7d' ? '7d' : selectedRange === '30d' ? '30d' : 'all',
      });
      setLiveOverview(data);
    } catch (err) {
      setLiveError(err?.detail || err?.message || 'Unable to load dashboard analytics from the backend.');
    } finally {
      setIsRefreshing(false);
    }
  }, [isLive]);

  useEffect(() => {
    if (!isLive) return;
    fetchLiveDashboard(dateRange);
  }, [isLive, dateRange, fetchLiveDashboard]);

  const activeKpis = useMemo(() => {
    if (!isLive) {
      return DASHBOARD_KPIS_BY_RANGE[dateRange] || DASHBOARD_KPIS_BY_RANGE['24h'];
    }
    const c = liveOverview?.counts || {};
    const totalIntersections = c.total_intersections ?? 0;
    const activeIntersections = c.active_intersections ?? 0;
    const activeJobs = c.jobs?.running ?? 0;
    const totalExperiments = c.total_experiments ?? 0;
    const completedExperiments = c.completed_experiments ?? 0;
    const totalVideos = c.total_videos ?? 0;
    const totalAnalyses = c.total_video_analyses ?? 0;
    const benchmarks = liveOverview?.controller_benchmarks || [];
    const avgWait =
      benchmarks.length > 0 && benchmarks[0].avg_waiting_time != null
        ? Number(benchmarks[0].avg_waiting_time).toFixed(1)
        : '—';
    const throughput =
      benchmarks.length > 0 && benchmarks[0].throughput != null
        ? formatNumber(Math.round(benchmarks[0].throughput))
        : '—';

    return {
      summary: {
        processedVideos: totalAnalyses,
        completedSimulations: completedExperiments,
      },
      totalIntersections: {
        value: String(totalIntersections),
        subtitle: `${activeIntersections} active · ${totalVideos} videos`,
        trend: { direction: 'neutral', value: liveOverview?.scope === 'system' ? 'System' : 'Personal', label: 'scope' },
      },
      activeSimulations: {
        value: String(activeJobs),
        subtitle: `${totalExperiments} total experiments`,
        badge: {
          label: activeJobs > 0 ? 'RUNNING' : 'IDLE',
          tone: activeJobs > 0 ? 'warning' : 'success',
        },
      },
      avgWaitingTime: {
        value: avgWait === '—' ? '—' : `${avgWait}s`,
        subtitle: liveOverview?.best_controller
          ? `Best: ${formatControllerLabel(liveOverview.best_controller)}`
          : 'No completed simulations yet',
        trend: { direction: 'neutral', value: `${c.total_ga_runs ?? 0} GA / ${c.total_rl_models ?? 0} RL`, label: 'artifacts' },
      },
      flowEfficiency: {
        value: throughput === '—' ? '—' : `${throughput}`,
        subtitle: benchmarks.length > 0 ? 'Mean throughput (veh)' : 'Run simulation to measure',
        trend: { direction: 'neutral', value: `${completedExperiments} done`, label: 'runs' },
      },
    };
  }, [isLive, liveOverview, dateRange]);

  const chartSeries = TRAFFIC_SERIES_BY_RANGE[chartRange] || TRAFFIC_SERIES_BY_RANGE['6h'];

  const liveBenchmarks = useMemo(() => {
    if (!isLive) return CONTROLLER_PERFORMANCE_BENCHMARKS;
    const colors = { fixed_time: '#94A3B8', ga: '#38BDF8', rl: '#34D399' };
    return (liveOverview?.controller_benchmarks || []).map((b) => ({
      controller_type: b.controller_type,
      shortLabel: formatControllerLabel(b.controller_type),
      avgWaitingTime: Number(b.avg_waiting_time || 0),
      throughput: Number(b.throughput || 0),
      color: colors[b.controller_type] || '#60A5FA',
    }));
  }, [isLive, liveOverview]);

  const liveActivities = useMemo(() => {
    if (!isLive) return RECENT_ACTIVITY_FIXTURES;
    return (liveOverview?.recent_activity || []).map((a, idx) => ({
      id: a.id || `act-${idx}`,
      icon: a.type === 'video' ? 'videocam' : a.type === 'report' ? 'assessment' : 'science',
      tone: a.status === 'FAILED' ? 'error' : a.status === 'COMPLETED' ? 'success' : 'primary',
      title: a.title || a.code || 'System Event',
      detail: a.detail || a.status || '',
      timeAgo: a.created_at ? new Date(a.created_at).toLocaleString() : 'Recent',
    }));
  }, [isLive, liveOverview]);

  const filteredExperiments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (isLive) {
      const rows = (liveOverview?.recent_experiments || []).map((e) => ({
        id: e.code || String(e.id),
        code: e.code || String(e.id),
        title: e.name,
        controller_type: e.controller_type,
        scenario: e.scenario,
        status: e.status,
        avgWait: e.avg_waiting_time != null ? `${Number(e.avg_waiting_time).toFixed(1)}s` : '—',
        createdAt: e.created_at ? String(e.created_at).slice(0, 10) : '—',
      }));
      if (!query) return rows;
      return rows.filter(
        (exp) =>
          exp.code.toLowerCase().includes(query) ||
          exp.title.toLowerCase().includes(query) ||
          exp.controller_type.toLowerCase().includes(query) ||
          exp.scenario.toLowerCase().includes(query)
      );
    }
    return RECENT_EXPERIMENTS_FIXTURES.filter((exp) => {
      const matchesRange = exp.ranges.includes(dateRange);
      if (!matchesRange) return false;
      if (!query) return true;
      return (
        exp.code.toLowerCase().includes(query) ||
        exp.title.toLowerCase().includes(query) ||
        exp.controller_type.toLowerCase().includes(query) ||
        exp.scenario.toLowerCase().includes(query) ||
        formatControllerLabel(exp.controller_type).toLowerCase().includes(query)
      );
    });
  }, [isLive, liveOverview, dateRange, searchQuery]);

  const handleRefresh = () => {
    if (isRefreshing) return;
    if (isLive) {
      setRefreshCount((prev) => prev + 1);
      fetchLiveDashboard(dateRange);
      return;
    }
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      setRefreshCount((prev) => prev + 1);
    }, 350);
  };

  const handleResetFilters = () => {
    setDateRange('7d');
    if (setSearchQuery) setSearchQuery('');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header & Controls */}
      <PageHeader
        title="Traffic Intelligence Dashboard"
        illustrative={!isLive}
        illustrativeLabel="Illustrative sample data"
        description={`Monitor corridor traffic conditions, active SUMO workers, and signal optimization performance. Processed videos: ${activeKpis.summary.processedVideos} · Completed simulations: ${activeKpis.summary.completedSimulations}${refreshCount > 0 ? ` · Refreshed (${refreshCount})` : ''}.`}
        actions={
          <>
            <label htmlFor="date-range-select" className="sr-only">
              Date and time filter
            </label>
            <select
              id="date-range-select"
              value={dateRange}
              onChange={(event) => setDateRange(event.target.value)}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-label-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            >
              {DASHBOARD_DATE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <SecondaryButton
              icon="refresh"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-busy={isRefreshing}
              className={isRefreshing ? '[&_.material-symbols-outlined]:animate-spin' : ''}
            >
              {isRefreshing ? 'Refreshing…' : 'Refresh'}
            </SecondaryButton>
          </>
        }
      />

      {liveError ? (
        <ErrorMessage
          variant="banner"
          title="Dashboard API error"
          message={liveError}
          onRetry={() => fetchLiveDashboard(dateRange)}
        />
      ) : null}

      {/* Top 4 KPI Cards */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <MetricCard
          title="Total Intersections"
          subtitle={activeKpis.totalIntersections.subtitle}
          value={activeKpis.totalIntersections.value}
          icon="hub"
          iconTone="primary"
          trend={activeKpis.totalIntersections.trend}
          loading={isRefreshing}
        />
        <MetricCard
          title="Active Simulations"
          subtitle={activeKpis.activeSimulations.subtitle}
          value={activeKpis.activeSimulations.value}
          icon="directions_car"
          iconTone="primary"
          badge={activeKpis.activeSimulations.badge}
          loading={isRefreshing}
        />
        <MetricCard
          title="Avg. Waiting Time"
          subtitle={activeKpis.avgWaitingTime.subtitle}
          value={activeKpis.avgWaitingTime.value}
          icon="schedule"
          iconTone="success"
          trend={activeKpis.avgWaitingTime.trend}
          loading={isRefreshing}
        />
        <MetricCard
          title="Flow Efficiency"
          subtitle={activeKpis.flowEfficiency.subtitle}
          value={activeKpis.flowEfficiency.value}
          icon="speed"
          iconTone="success"
          trend={activeKpis.flowEfficiency.trend}
          loading={isRefreshing}
        />
      </section>

      {/* Section 1: Full-Width Traffic Analytics Chart */}
      <section aria-label="Traffic Overview">
        <TrafficChart
          data={chartSeries}
          selectedRange={chartRange}
          onRangeChange={setChartRange}
          loading={isRefreshing}
          illustrative
        />
      </section>

      {/* Section 2 & 3: Intersection Monitoring + Controller Performance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <IntersectionMonitoringCard />
        <ControllerPerformanceCard benchmarks={liveBenchmarks} />
      </section>

      {/* Section 4 & 5: Recent Experiments + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <RecentExperiments
            experiments={filteredExperiments}
            loading={isRefreshing}
            illustrative={!isLive}
            hasActiveFilter={Boolean(searchQuery.trim()) || dateRange === '1h'}
            onClearFilter={handleResetFilters}
          />
        </div>
        <RecentActivityCard activities={liveActivities} />
      </section>
    </div>
  );
}
