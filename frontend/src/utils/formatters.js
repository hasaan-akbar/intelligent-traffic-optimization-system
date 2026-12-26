/**
 * ITSOS Formatting Utilities
 *
 * Pure formatters aligned with docs/SRS.md (Section 6.7, Table 9, Table 14, Table 17)
 * and docs/api_specification.md canonical enum values.
 */

const CONTROLLER_LABELS = {
  fixed_time: 'Fixed-Time (Baseline)',
  rl: 'Tabular Q-Learning (RL)',
  ga: 'Genetic Algorithm (GA)',
};

const SCENARIO_LABELS = {
  low: 'Low Traffic',
  medium: 'Medium Traffic',
  high: 'High Traffic',
  rush_hour: 'Rush Hour',
};

const STATUS_LABELS = {
  IDLE: 'Idle',
  CREATED: 'Created',
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  RUNNING: 'Running',
  TRAINING: 'Training',
  OPTIMIZING: 'Optimizing',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  STOPPED: 'Stopped',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed',
};

const DENSITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  moderate: 'Medium',
  high: 'High',
};

const METRIC_LABELS = {
  avg_waiting_time: 'Avg. Waiting Time',
  avg_queue_length: 'Avg. Queue Length',
  total_delay: 'Total Delay',
  throughput: 'Vehicle Throughput',
  max_waiting_time: 'Max Waiting Time',
  completion_rate: 'Completion Rate',
};

export function formatNumber(value, decimals = 0, fallback = '—') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return fallback;
  }
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSeconds(seconds, decimals = 1, fallback = '—') {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) {
    return fallback;
  }
  return `${formatNumber(seconds, decimals)} s`;
}

export function formatDuration(totalSeconds, fallback = '00:00') {
  if (totalSeconds === null || totalSeconds === undefined || Number.isNaN(Number(totalSeconds))) {
    return fallback;
  }
  const clamped = Math.max(0, Math.floor(Number(totalSeconds)));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(secs)}` : `${pad(minutes)}:${pad(secs)}`;
}

export function formatPercent(value, { isFraction = false, decimals = 1, fallback = '—' } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return fallback;
  }
  const pct = isFraction ? Number(value) * 100 : Number(value);
  return `${formatNumber(pct, decimals)}%`;
}

export function formatFileSize(bytes, fallback = '0 B') {
  if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes)) || Number(bytes) < 0) {
    return fallback;
  }
  const num = Number(bytes);
  if (num === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(num) / Math.log(1024)), units.length - 1);
  const scaled = num / 1024 ** idx;
  return `${scaled.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDateTime(input, fallback = '—') {
  if (!input) return fallback;
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return fallback;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${mins}`;
}

export function formatControllerLabel(controllerType) {
  if (!controllerType) return 'Unassigned';
  const key = String(controllerType).toLowerCase();
  return CONTROLLER_LABELS[key] || controllerType;
}

export function formatScenarioLabel(scenario) {
  if (!scenario) return '—';
  const key = String(scenario).toLowerCase();
  return SCENARIO_LABELS[key] || scenario;
}

export function formatStatusLabel(status) {
  if (!status) return 'Unknown';
  const key = String(status).toUpperCase();
  return STATUS_LABELS[key] || status;
}

export function formatDensityLabel(level) {
  if (!level) return '—';
  const key = String(level).toLowerCase();
  return DENSITY_LABELS[key] || level;
}

export function formatMetricLabel(metricKey) {
  if (!metricKey) return '—';
  return METRIC_LABELS[metricKey] || metricKey;
}

export function getInitials(name, fallback = 'US') {
  if (!name || typeof name !== 'string') return fallback;
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p && !/^(dr|mr|mrs|ms|prof)\.?$/i.test(p));
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
