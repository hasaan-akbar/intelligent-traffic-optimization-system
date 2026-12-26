import { DataTable } from '../common/DataTable';
import { StatusBadge } from '../common/StatusBadge';
import { TrafficLight } from './TrafficLight';

const SIGNAL_BADGE_META = {
  green: { label: 'Green', tone: 'success' },
  yellow: { label: 'Yellow', tone: 'warning' },
  red: { label: 'Red', tone: 'error' },
};

export function LaneQueue({ lanes = [], loading = false }) {
  const columns = [
    {
      key: 'laneId',
      label: 'Lane ID',
      mono: true,
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-primary font-medium">{row.laneId}</span>
          <span className="font-body text-body-sm text-outline">{row.approach}</span>
        </div>
      ),
    },
    {
      key: 'vehicles',
      label: 'Vehicles',
      mono: true,
    },
    {
      key: 'queue',
      label: 'Queue',
      mono: true,
      render: (row) => (
        <span className={row.queue > 0 ? 'text-warning font-medium' : 'text-on-surface'}>
          {row.queue} veh
        </span>
      ),
    },
    {
      key: 'avgSpeed',
      label: 'Avg. Speed',
      mono: true,
      render: (row) => `${Number(row.avgSpeed).toFixed(1)} km/h`,
    },
    {
      key: 'signal',
      label: 'Signal',
      render: (row) => {
        const meta = SIGNAL_BADGE_META[row.signal] || SIGNAL_BADGE_META.red;
        return (
          <div className="inline-flex items-center gap-2">
            <TrafficLight state={row.signal} size="sm" />
            <StatusBadge tone={meta.tone} label={meta.label} />
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      title="Lane Monitoring"
      subtitle="Illustrative lane telemetry"
      columns={columns}
      data={lanes}
      rowKey="laneId"
      loading={loading}
      emptyTitle="No lane telemetry active"
      emptyDescription="Start the illustrative preview to inspect per-lane vehicle counts, queues, speeds, and signal status."
    />
  );
}

export default LaneQueue;
