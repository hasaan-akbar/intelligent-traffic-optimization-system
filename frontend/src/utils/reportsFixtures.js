/**
 * ITSOS Reports & Analytics — Illustrative Frontend-Only Fixtures
 *
 * Strictly grounded in docs/SRS.md (FR-14, WP-06, AT-09):
 * - Supported output formats: PDF and CSV.
 * - Supported report types: Simulation, Video Analysis, GA Optimization,
 *   RL Training, and Controller Comparison.
 * - Canonical controllers: Fixed-Time, Genetic Algorithm, Tabular Q-Learning RL.
 *
 * All report records, charts, tables, and exports are clearly labeled
 * illustrative sample data prior to FastAPI/Pandas/PDF backend integration.
 */

export const REPORT_TYPES = [
  { value: 'simulation', label: 'Simulation Report' },
  { value: 'video_analysis', label: 'Video Analysis Report' },
  { value: 'ga_optimization', label: 'GA Optimization Report' },
  { value: 'rl_training', label: 'RL Training Report' },
  { value: 'controller_comparison', label: 'Controller Comparison Report' },
];

export const REPORT_INTERSECTIONS = [
  { id: 'INT-001', label: 'INT-001 · Four-Way SUMO Network' },
  { id: 'SMP-104', label: 'SMP-104 · Arterial Peak Sample' },
];

export const REPORT_SCENARIOS = [
  { value: 'low', label: 'Low Traffic' },
  { value: 'medium', label: 'Medium Traffic' },
  { value: 'high', label: 'High Traffic' },
  { value: 'rush_hour', label: 'Rush Hour' },
];

export const REPORT_CONTROLLERS = [
  { value: 'all', label: 'All Controllers (3-Way)' },
  { value: 'fixed_time', label: 'Fixed-Time (Baseline)' },
  { value: 'ga', label: 'Genetic Algorithm (GA)' },
  { value: 'rl', label: 'Tabular Q-Learning (RL)' },
];

export const REPORT_EXPERIMENTS = [
  { id: 'EXP-208', label: 'EXP-208 · Q-Learning 4-Way Benchmark' },
  { id: 'EXP-207', label: 'EXP-207 · GA Peak Timing Search' },
  { id: 'EXP-206', label: 'EXP-206 · Fixed-Time 4-Way Baseline' },
  { id: 'EXP-205', label: 'EXP-205 · GA Medium Demand Benchmark' },
  { id: 'CV-118', label: 'CV-118 · Arterial Camera Vehicle Counts' },
  { id: 'SIM-892', label: 'SIM-892 · SUMO Rush-Hour Baseline' },
];

export const REPORT_DATE_RANGES = [
  { value: '7d', label: 'Nov 19 – Nov 26, 2026 (Last 7 Days)' },
  { value: '24h', label: 'Last 24 Hours' },
  { value: '30d', label: 'Last 30 Days' },
];

export const REPORT_DEFAULT_CONFIG = {
  reportName: 'INT-001 Rush-Hour Controller Comparison',
  reportType: 'controller_comparison',
  intersectionId: 'INT-001',
  scenario: 'rush_hour',
  controllerType: 'all',
  experimentId: 'EXP-208',
  dateRange: '7d',
  format: 'PDF',
};

export const INITIAL_REPORTS_FIXTURES = [
  {
    id: 'RPT-2026-208',
    name: 'INT-001 Rush-Hour Controller Comparison',
    reportType: 'controller_comparison',
    reportTypeLabel: 'Controller Comparison Report',
    experimentId: 'EXP-208',
    intersectionId: 'INT-001',
    scenario: 'rush_hour',
    controllerType: 'all',
    generatedDate: '2026-11-25',
    generatedLabel: 'Nov 25, 2026 · 07:15',
    recent: true,
    format: 'PDF',
    status: 'Completed',
    seed: 42,
    durationSec: 3600,
    executiveSummary:
      'This illustrative sample report summarizes a 3,600-second SUMO evaluation on INT-001 (Four-Way SUMO Network) under Rush Hour demand (Seed 42). Under these sample conditions, both Genetic Algorithm and Tabular Q-Learning reduced average waiting time and queue length compared to the Fixed-Time baseline.',
    metrics: [
      { label: 'Avg. Waiting Time', value: '24.8 s', delta: '-41.5% vs Fixed-Time', tone: 'success' },
      { label: 'Avg. Queue Length', value: '6.4 veh', delta: '-44.8% vs Fixed-Time', tone: 'success' },
      { label: 'Vehicle Throughput', value: '1,842 v/h', delta: '+24.5% vs Fixed-Time', tone: 'success' },
      { label: 'Avg. Travel Time', value: '88.2 s', delta: '-25.5% vs Fixed-Time', tone: 'success' },
    ],
    chartTitle: 'Waiting Time Comparison (s/veh)',
    chartSubtitle: 'Lower is better · Illustrative sample',
    chartData: [
      { label: 'Waiting Time', fixed_time: 42.4, ga: 28.9, rl: 24.8 },
    ],
    tableRows: [
      { metric: 'Waiting Time', fixed: '42.4 s', ga: '28.9 s', rl: '24.8 s', winner: 'rl' },
      { metric: 'Queue Length', fixed: '11.6 veh', ga: '7.8 veh', rl: '6.4 veh', winner: 'rl' },
      { metric: 'Throughput', fixed: '1,480 v/h', ga: '1,720 v/h', rl: '1,842 v/h', winner: 'rl' },
      { metric: 'Travel Time', fixed: '118.4 s', ga: '86.5 s', rl: '88.2 s', winner: 'ga' },
    ],
    conclusion:
      'Under this illustrative Rush Hour profile on INT-001, Tabular Q-Learning achieved the lowest sample waiting time and highest throughput, whereas the Genetic Algorithm produced deterministic phase timing with the shortest sample travel time. Final controller rankings require multi-seed backend SUMO verification.',
  },
  {
    id: 'RPT-2026-207',
    name: 'Tabular Q-Learning Convergence Summary',
    reportType: 'rl_training',
    reportTypeLabel: 'RL Training Report',
    experimentId: 'EXP-208',
    intersectionId: 'INT-001',
    scenario: 'medium',
    controllerType: 'rl',
    generatedDate: '2026-11-24',
    generatedLabel: 'Nov 24, 2026 · 18:40',
    recent: true,
    format: 'PDF',
    status: 'Completed',
    seed: 42,
    durationSec: 3600,
    executiveSummary:
      'Illustrative training report for Tabular Q-Learning (α=0.10, γ=0.95, 200 episodes) evaluated on INT-001 under Medium Traffic demand. Episodic cumulative reward stabilized from -468.0 to -138.4 across the sample training curve.',
    metrics: [
      { label: 'Best Episode Reward', value: '-138.4', delta: '+70.4% vs Ep 1', tone: 'success' },
      { label: 'Avg. Waiting Time', value: '21.2 s', delta: '-32.5% vs Baseline', tone: 'success' },
      { label: 'Avg. Queue Length', value: '5.8 veh', delta: '-38.9% vs Baseline', tone: 'success' },
      { label: 'Flow Efficiency', value: '88.4%', delta: 'Sample policy eval', tone: 'primary' },
    ],
    chartTitle: 'Delay Comparison After Training (s/veh)',
    chartSubtitle: 'Trained Q-Table vs Reference Controllers · Sample',
    chartData: [
      { label: 'Waiting Time', fixed_time: 31.4, ga: 24.8, rl: 21.2 },
    ],
    tableRows: [
      { metric: 'Waiting Time', fixed: '31.4 s', ga: '24.8 s', rl: '21.2 s', winner: 'rl' },
      { metric: 'Queue Length', fixed: '9.5 veh', ga: '7.2 veh', rl: '5.8 veh', winner: 'rl' },
      { metric: 'Throughput', fixed: '1,490 v/h', ga: '1,760 v/h', rl: '1,895 v/h', winner: 'rl' },
    ],
    conclusion:
      'In this illustrative training run, the discretized Tabular Q-Learning policy converged smoothly without destabilizing clearance intervals (ISR-04). Real training convergence will be validated once TraCI integration is active.',
  },
  {
    id: 'RPT-2026-205',
    name: 'GA Timing Generation Metrics',
    reportType: 'ga_optimization',
    reportTypeLabel: 'GA Optimization Report',
    experimentId: 'EXP-205',
    intersectionId: 'INT-001',
    scenario: 'medium',
    controllerType: 'ga',
    generatedDate: '2026-11-24',
    generatedLabel: 'Nov 24, 2026 · 14:12',
    recent: true,
    format: 'CSV',
    status: 'Completed',
    seed: 42,
    durationSec: 3600,
    executiveSummary:
      'Tabular CSV summary of Genetic Algorithm population fitness (F = -(α·W̄ + β·Q̄)) across 50 illustrative generations on INT-001, producing a 72-second signal cycle (34s N/S green, 28s E/W green, 3s yellow, 2s all-red).',
    metrics: [
      { label: 'Best Fitness', value: '-18.4', delta: 'Gen 50 optimum', tone: 'success' },
      { label: 'Avg. Waiting Time', value: '23.6 s', delta: '-24.8% vs Fixed-Time', tone: 'success' },
      { label: 'Total Cycle Length', value: '72 s', delta: 'ISR-04 compliant', tone: 'primary' },
      { label: 'Throughput', value: '1,795 v/h', delta: '+20.5% vs Fixed-Time', tone: 'success' },
    ],
    chartTitle: 'Evolved GA Plan vs Baseline (s/veh)',
    chartSubtitle: 'Illustrative sample comparison',
    chartData: [
      { label: 'Waiting Time', fixed_time: 31.4, ga: 23.6, rl: 21.2 },
    ],
    tableRows: [
      { metric: 'Waiting Time', fixed: '31.4 s', ga: '23.6 s', rl: '21.2 s', winner: 'rl' },
      { metric: 'Travel Time', fixed: '55.8 s', ga: '44.9 s', rl: '46.2 s', winner: 'ga' },
      { metric: 'Avg. Speed', fixed: '31.2 km/h', ga: '39.4 km/h', rl: '38.1 km/h', winner: 'ga' },
    ],
    conclusion:
      'The illustrative GA timing plan offers deterministic fixed-cycle execution with lower corridor travel time, making it practical when live intersection detector streams are unavailable.',
  },
  {
    id: 'RPT-2026-118',
    name: 'Arterial Camera Vehicle Counts',
    reportType: 'video_analysis',
    reportTypeLabel: 'Video Analysis Report',
    experimentId: 'CV-118',
    intersectionId: 'SMP-104',
    scenario: 'high',
    controllerType: 'fixed_time',
    generatedDate: '2026-11-23',
    generatedLabel: 'Nov 23, 2026 · 11:05',
    recent: true,
    format: 'CSV',
    status: 'Generating',
    seed: 108,
    durationSec: 1800,
    executiveSummary:
      'Sample video-derived directional vehicle count export from SMP-104 traffic footage used to estimate intersection demand profiles for SUMO scenario configuration (VPR-05).',
    metrics: [
      { label: 'Total Vehicles', value: '312', delta: 'Sample clip count', tone: 'primary' },
      { label: 'Cars Detected', value: '198', delta: '63.5% share', tone: 'primary' },
      { label: 'Estimated Density', value: 'High', delta: 'Peak arrival rate', tone: 'warning' },
      { label: 'Frame Rate', value: '30 FPS', delta: 'MP4 validated', tone: 'success' },
    ],
    chartTitle: 'Associated Demand Waiting Time Reference (s/veh)',
    chartSubtitle: 'High-demand sample profile on SMP-104',
    chartData: [
      { label: 'Waiting Time', fixed_time: 48.8, ga: 35.2, rl: 32.9 },
    ],
    tableRows: [
      { metric: 'Waiting Time', fixed: '48.8 s', ga: '35.2 s', rl: '32.9 s', winner: 'rl' },
      { metric: 'Queue Length', fixed: '15.6 veh', ga: '11.4 veh', rl: '10.2 veh', winner: 'rl' },
      { metric: 'Throughput', fixed: '1,640 v/h', ga: '1,980 v/h', rl: '2,050 v/h', winner: 'rl' },
    ],
    conclusion:
      'Video analysis counts serve as demand estimation inputs for simulation setup rather than live real-time signal actuation (SRS Sec. 6.1).',
  },
  {
    id: 'RPT-2026-892',
    name: 'SUMO Baseline Morning Rush',
    reportType: 'simulation',
    reportTypeLabel: 'Simulation Report',
    experimentId: 'SIM-892',
    intersectionId: 'INT-001',
    scenario: 'rush_hour',
    controllerType: 'fixed_time',
    generatedDate: '2026-11-12',
    generatedLabel: 'Nov 12, 2026 · 09:30',
    recent: false,
    format: 'PDF',
    status: 'Failed',
    seed: 42,
    durationSec: 3600,
    executiveSummary:
      'Illustrative failed report compilation state demonstrating NFR-03 retry recovery when an underlying simulation artifact is temporarily unavailable.',
    metrics: [
      { label: 'Avg. Waiting Time', value: '58.2 s', delta: 'Baseline reference', tone: 'warning' },
      { label: 'Avg. Queue Length', value: '19.4 veh', delta: 'Peak saturation', tone: 'warning' },
      { label: 'Vehicle Throughput', value: '1,680 v/h', delta: 'Fixed 65s cycle', tone: 'primary' },
      { label: 'Status', value: 'Retry Ready', delta: 'NFR-03 handling', tone: 'error' },
    ],
    chartTitle: 'Baseline Rush-Hour Delay Reference (s/veh)',
    chartSubtitle: 'Illustrative sample',
    chartData: [
      { label: 'Waiting Time', fixed_time: 58.2, ga: 41.0, rl: 37.6 },
    ],
    tableRows: [
      { metric: 'Waiting Time', fixed: '58.2 s', ga: '41.0 s', rl: '37.6 s', winner: 'rl' },
      { metric: 'Queue Length', fixed: '19.4 veh', ga: '13.8 veh', rl: '12.1 veh', winner: 'rl' },
      { metric: 'Throughput', fixed: '1,680 v/h', ga: '2,080 v/h', rl: '2,190 v/h', winner: 'rl' },
    ],
    conclusion:
      'Click Retry in Report History to re-compile this illustrative report record and enable preview export.',
  },
];

export function buildReportSampleCsv(report) {
  const headerLines = [
    ['ITSOS Sample Report Export (Frontend Preview — Not Backend Production Data)'],
    ['Report ID', report.id],
    ['Report Name', report.name],
    ['Report Type', report.reportTypeLabel],
    ['Experiment', report.experimentId],
    ['Intersection', report.intersectionId],
    ['Scenario', report.scenario],
    ['Generated', report.generatedLabel],
    [],
    ['Metric', 'Fixed-Time', 'Genetic Algorithm', 'Tabular Q-Learning RL'],
    ...(report.tableRows || []).map((row) => [row.metric, row.fixed, row.ga, row.rl]),
  ];

  return headerLines
    .map((cols) => cols.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
