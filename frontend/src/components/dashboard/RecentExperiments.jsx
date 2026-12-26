import { Link } from 'react-router-dom';
import { formatControllerLabel, formatScenarioLabel } from '../../utils/formatters';
import { DataTable } from '../common/DataTable';
import { StatusBadge } from '../common/StatusBadge';

export function RecentExperiments({
  experiments = [],
  loading = false,
  illustrative = true,
  onClearFilter,
  hasActiveFilter = false,
}) {
  const columns = [
    {
      key: 'code',
      label: 'Experiment',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-mono-sm text-on-surface">
            {row.code} · {row.title}
          </span>
          <span className="font-mono text-mono-sm text-outline">Seed {row.seed}</span>
        </div>
      ),
    },
    {
      key: 'controller_type',
      label: 'Controller',
      render: (row) => (
        <span className="font-body text-body-sm text-on-surface-variant">
          {formatControllerLabel(row.controller_type)}
        </span>
      ),
    },
    {
      key: 'scenario',
      label: 'Traffic Scenario',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-body text-body-sm text-on-surface">
            {formatScenarioLabel(row.scenario)}
          </span>
          {row.scenarioDetail ? (
            <span className="font-body text-body-sm text-outline">{row.scenarioDetail}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge
          status={row.status}
          label={row.status === 'PENDING' ? 'Queued' : undefined}
          tone={row.status === 'RUNNING' ? 'primary' : undefined}
        />
      ),
    },
    {
      key: 'dateLabel',
      label: 'Date',
      mono: true,
      cellClassName: 'text-on-surface-variant text-mono-sm',
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <Link
          to={`/experiments?selected=${encodeURIComponent(row.code)}`}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          View details
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      title="Recent Experiments"
      subtitle="Illustrative experiment configurations"
      illustrative={illustrative}
      columns={columns}
      data={experiments}
      loading={loading}
      emptyTitle={hasActiveFilter ? 'No matching experiments' : 'No recent experiments'}
      emptyDescription={
        hasActiveFilter
          ? 'No sample experiments match the active search query or date filter.'
          : 'Run a Fixed-Time, Tabular Q-Learning, or Genetic Algorithm experiment to view results here.'
      }
      emptyActionLabel={hasActiveFilter && onClearFilter ? 'Reset filters' : undefined}
      onEmptyAction={hasActiveFilter ? onClearFilter : undefined}
      toolbar={
        <Link to="/experiments" className="font-label text-label-md text-primary hover:underline">
          View all
        </Link>
      }
    />
  );
}

export default RecentExperiments;
