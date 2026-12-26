/**
 * ITSOS Dashboard Illustrative Sample Fixtures
 *
 * Strictly frontend-only illustrative data for UI demonstration prior to
 * FastAPI backend, MySQL, and SUMO/TraCI integration.
 *
 * All controller and scenario identifiers strictly follow docs/SRS.md
 * (Fixed-Time, Tabular Q-Learning RL, Genetic Algorithm; low/medium/high/rush_hour).
 */

export const DASHBOARD_DATE_OPTIONS = [
  { value: '1h', label: 'Last 1 hour' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
];

export const CHART_TIME_RANGES = [
  { value: '1h', label: '1H' },
  { value: '6h', label: '6H' },
  { value: '24h', label: '24H' },
];

export const DASHBOARD_KPIS_BY_RANGE = {
  '1h': {
    totalIntersections: {
      value: '24',
      subtitle: '4 arterial corridors',
      trend: { label: '+2 this month', direction: 'neutral', tone: 'neutral' },
    },
    activeSimulations: {
      value: '2',
      subtitle: 'SUMO + TraCI workers',
      badge: { label: 'Running', tone: 'success' },
    },
    avgWaitingTime: {
      value: '22.4 s',
      subtitle: 'Vehicle control delay',
      trend: { label: '-21.0%', direction: 'down', tone: 'success' },
    },
    flowEfficiency: {
      value: '86.2%',
      subtitle: 'Throughput vs. saturation',
      trend: { label: '+12.4%', direction: 'up', tone: 'success' },
    },
    summary: {
      processedVideos: 2,
      completedSimulations: 4,
      bestController: 'rl',
    },
  },
  '24h': {
    totalIntersections: {
      value: '24',
      subtitle: '4 arterial corridors',
      trend: { label: '+2 this month', direction: 'neutral', tone: 'neutral' },
    },
    activeSimulations: {
      value: '3',
      subtitle: 'SUMO + TraCI workers',
      badge: { label: 'Running', tone: 'success' },
    },
    avgWaitingTime: {
      value: '24.8 s',
      subtitle: 'Vehicle control delay',
      trend: { label: '-18.4%', direction: 'down', tone: 'success' },
    },
    flowEfficiency: {
      value: '84.6%',
      subtitle: 'Throughput vs. saturation',
      trend: { label: '+11.2%', direction: 'up', tone: 'success' },
    },
    summary: {
      processedVideos: 4,
      completedSimulations: 9,
      bestController: 'rl',
    },
  },
  '7d': {
    totalIntersections: {
      value: '24',
      subtitle: '4 arterial corridors',
      trend: { label: '+2 this month', direction: 'neutral', tone: 'neutral' },
    },
    activeSimulations: {
      value: '5',
      subtitle: 'SUMO + TraCI workers',
      badge: { label: 'Running', tone: 'success' },
    },
    avgWaitingTime: {
      value: '26.1 s',
      subtitle: 'Vehicle control delay',
      trend: { label: '-15.2%', direction: 'down', tone: 'success' },
    },
    flowEfficiency: {
      value: '82.9%',
      subtitle: 'Throughput vs. saturation',
      trend: { label: '+9.6%', direction: 'up', tone: 'success' },
    },
    summary: {
      processedVideos: 11,
      completedSimulations: 27,
      bestController: 'rl',
    },
  },
};

export const TRAFFIC_SERIES_BY_RANGE = {
  '1h': [
    { time: '11:00', vehicleCount: 1180, avgWait: 24.5, flowTrend: 78 },
    { time: '11:10', vehicleCount: 1320, avgWait: 26.2, flowTrend: 80 },
    { time: '11:20', vehicleCount: 1490, avgWait: 25.0, flowTrend: 82 },
    { time: '11:30', vehicleCount: 1610, avgWait: 23.4, flowTrend: 84 },
    { time: '11:40', vehicleCount: 1540, avgWait: 22.1, flowTrend: 85 },
    { time: '11:50', vehicleCount: 1470, avgWait: 21.8, flowTrend: 86 },
    { time: '12:00', vehicleCount: 1390, avgWait: 22.4, flowTrend: 86 },
  ],
  '6h': [
    { time: '06:00', vehicleCount: 820, avgWait: 18.2, flowTrend: 74 },
    { time: '06:45', vehicleCount: 1140, avgWait: 21.5, flowTrend: 76 },
    { time: '07:30', vehicleCount: 1680, avgWait: 29.4, flowTrend: 79 },
    { time: '08:15', vehicleCount: 1940, avgWait: 33.1, flowTrend: 81 },
    { time: '09:00', vehicleCount: 1810, avgWait: 27.6, flowTrend: 83 },
    { time: '09:45', vehicleCount: 2050, avgWait: 25.2, flowTrend: 85 },
    { time: '10:30', vehicleCount: 2160, avgWait: 24.0, flowTrend: 86 },
    { time: '11:15', vehicleCount: 1860, avgWait: 22.5, flowTrend: 87 },
    { time: '12:00', vehicleCount: 1620, avgWait: 21.2, flowTrend: 88 },
  ],
  '24h': [
    { time: '00:00', vehicleCount: 410, avgWait: 12.1, flowTrend: 92 },
    { time: '03:00', vehicleCount: 320, avgWait: 10.8, flowTrend: 94 },
    { time: '06:00', vehicleCount: 940, avgWait: 19.4, flowTrend: 84 },
    { time: '09:00', vehicleCount: 2120, avgWait: 34.2, flowTrend: 76 },
    { time: '12:00', vehicleCount: 1640, avgWait: 24.8, flowTrend: 85 },
    { time: '15:00', vehicleCount: 1790, avgWait: 26.5, flowTrend: 83 },
    { time: '18:00', vehicleCount: 2280, avgWait: 35.8, flowTrend: 74 },
    { time: '21:00', vehicleCount: 1120, avgWait: 18.6, flowTrend: 88 },
    { time: '23:59', vehicleCount: 540, avgWait: 13.4, flowTrend: 91 },
  ],
};

export const INTERSECTION_MONITORING_NODES = [
  { id: 'INT-101', shortId: '101', label: '1st & Pine', cx: 150, cy: 55, labelY: 34, status: 'Normal' },
  { id: 'INT-102', shortId: '102', label: '3rd & Pine', cx: 300, cy: 55, labelY: 34, status: 'Moderate' },
  { id: 'INT-104', shortId: '104', label: '5th & Pine', cx: 450, cy: 55, labelY: 34, status: 'Congested' },
  { id: 'INT-108', shortId: '108', label: 'Market & 2nd', cx: 150, cy: 140, labelY: 170, status: 'Normal' },
  { id: 'INT-112', shortId: '112', label: 'Broadway & Oak', cx: 300, cy: 140, labelY: 170, status: 'Moderate' },
  { id: 'INT-115', shortId: '115', label: '5th & Oak', cx: 450, cy: 140, labelY: 170, status: 'Normal' },
];

export const FEATURED_INTERSECTIONS = [
  { id: 'INT-104', name: '5th Ave & Pine St', status: 'Congested' },
  { id: 'INT-112', name: 'Broadway & Oak', status: 'Moderate' },
  { id: 'INT-108', name: 'Market St & 2nd', status: 'Normal' },
];

export const CONTROLLER_PERFORMANCE_BENCHMARKS = [
  {
    controller_type: 'fixed_time',
    shortLabel: 'Fixed-Time',
    avgWaitingTime: 31.4,
    throughput: 1490,
    color: '#FBBF24',
  },
  {
    controller_type: 'ga',
    shortLabel: 'GA Optimizer',
    avgWaitingTime: 24.8,
    throughput: 1760,
    color: '#2563EB',
  },
  {
    controller_type: 'rl',
    shortLabel: 'Q-Learning RL',
    avgWaitingTime: 21.2,
    throughput: 1895,
    color: '#34D399',
  },
];

export const RECENT_EXPERIMENTS_FIXTURES = [
  {
    id: 208,
    code: 'EXP-208',
    title: 'Peak-AM',
    controller_type: 'rl',
    scenario: 'rush_hour',
    scenarioDetail: 'Four-Way · 1,800 v/h',
    seed: 42,
    status: 'COMPLETED',
    dateLabel: 'Nov 25',
    ranges: ['1h', '24h', '7d'],
  },
  {
    id: 207,
    code: 'EXP-207',
    title: 'Arterial-4',
    controller_type: 'ga',
    scenario: 'high',
    scenarioDetail: 'INT-104 · High Demand',
    seed: 42,
    status: 'RUNNING',
    dateLabel: 'Nov 25',
    ranges: ['1h', '24h', '7d'],
  },
  {
    id: 206,
    code: 'EXP-206',
    title: 'Baseline',
    controller_type: 'fixed_time',
    scenario: 'medium',
    scenarioDetail: 'Four-Way · 920 v/h',
    seed: 42,
    status: 'PENDING',
    dateLabel: 'Nov 24',
    ranges: ['24h', '7d'],
  },
  {
    id: 205,
    code: 'EXP-205',
    title: 'Off-Peak-Ref',
    controller_type: 'fixed_time',
    scenario: 'low',
    scenarioDetail: 'Four-Way · 480 v/h',
    seed: 100,
    status: 'COMPLETED',
    dateLabel: 'Nov 22',
    ranges: ['7d'],
  },
];

export const RECENT_ACTIVITY_FIXTURES = [
  {
    id: 'act-1',
    icon: 'directions_car',
    tone: 'primary',
    title: 'SUMO simulation queued',
    detail: 'Four-Way Intersection · Seed 42 · 3,600 s',
    timeAgo: '10 mins ago',
  },
  {
    id: 'act-2',
    icon: 'videocam',
    tone: 'success',
    title: 'Video vehicle counting ready',
    detail: 'INT-104_cam_north.mp4 · Detector sample',
    timeAgo: '42 mins ago',
  },
  {
    id: 'act-3',
    icon: 'genetics',
    tone: 'warning',
    title: 'GA phase timing generation #50',
    detail: 'Green-duration chromosome plan converged',
    timeAgo: '2 hrs ago',
  },
];
