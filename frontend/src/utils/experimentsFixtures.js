/**
 * ITSOS Experiments Management — Illustrative Session Fixtures
 *
 * Strictly grounded in docs/SRS.md (FR-11, FR-15, NFR-05, NFR-06, VAL-03):
 * - Canonical controller types: fixed_time, rl (Tabular Q-Learning), ga (Genetic Algorithm)
 * - Canonical traffic scenarios: low, medium, high, rush_hour
 * - Experiment IDs aligned with dashboardFixtures.js (EXP-208 .. EXP-202)
 *
 * All telemetry, metrics, timelines, and logs are clearly labeled illustrative
 * frontend-only sample data prior to FastAPI/MySQL/SUMO integration.
 */

export const EXPERIMENTS_REFERENCE_DATE = '2026-11-26';

export const EXPERIMENT_INTERSECTIONS = [
  { id: 'INT-001', label: 'INT-001 · Four-Way SUMO Network', sumoCfg: 'base_4way.sumocfg' },
  { id: 'SMP-104', label: 'SMP-104 · Arterial Peak Sample', sumoCfg: 'arterial_peak.sumocfg' },
];

export const EXPERIMENT_CONTROLLER_OPTIONS = [
  { value: 'fixed_time', label: 'Fixed-Time (Baseline)' },
  { value: 'ga', label: 'Genetic Algorithm (GA)' },
  { value: 'rl', label: 'Tabular Q-Learning (RL)' },
];

export const EXPERIMENT_SCENARIO_OPTIONS = [
  { value: 'low', label: 'Low Traffic' },
  { value: 'medium', label: 'Medium Traffic' },
  { value: 'high', label: 'High Traffic' },
  { value: 'rush_hour', label: 'Rush Hour' },
];

export const EXPERIMENT_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'RUNNING', label: 'Running' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
];

export const DEFAULT_CONTROLLER_PARAMS_JSON = {
  fixed_time: JSON.stringify(
    { fixed_green_durations: [30, 30, 25, 25], yellow_interval: 3, clearance_interval: 2 },
    null,
    2
  ),
  ga: JSON.stringify(
    { population_size: 40, generations: 50, mutation_rate: 0.08, crossover_rate: 0.8 },
    null,
    2
  ),
  rl: JSON.stringify(
    { agent: 'tabular_q_learning', learning_rate: 0.1, discount_factor: 0.95, episodes: 200 },
    null,
    2
  ),
};

export const INITIAL_EXPERIMENTS_FIXTURES = [
  {
    id: 'EXP-208',
    name: 'Q-Learning Adaptive 4-Way Benchmark',
    description:
      'Reproducible evaluation of trained Tabular Q-Learning policy against balanced medium 4-way SUMO demand.',
    controller_type: 'rl',
    controllerArtifact: 'qtable_4way_v2.pkl',
    scenario: 'medium',
    intersection_id: 'INT-001',
    status: 'COMPLETED',
    created_date: '2026-11-25',
    sumo_cfg: 'base_4way.sumocfg',
    seed: 42,
    simulation_duration: 3600,
    controller_params: {
      agent: 'tabular_q_learning',
      learning_rate: 0.1,
      discount_factor: 0.95,
      epsilon_start: 0.15,
      episodes: 200,
    },
    metrics: {
      avgWaitingTimeSec: 21.2,
      avgQueueVeh: 5.8,
      throughputVph: 1895,
      flowEfficiencyPct: 88.4,
    },
    telemetry: [
      { label: '00:00', avgWaitSec: 27.4, avgQueueVeh: 7.2 },
      { label: '10:00', avgWaitSec: 24.8, avgQueueVeh: 6.6 },
      { label: '20:00', avgWaitSec: 22.9, avgQueueVeh: 6.1 },
      { label: '30:00', avgWaitSec: 21.5, avgQueueVeh: 5.9 },
      { label: '40:00', avgWaitSec: 21.9, avgQueueVeh: 6.0 },
      { label: '50:00', avgWaitSec: 20.8, avgQueueVeh: 5.6 },
      { label: '60:00', avgWaitSec: 21.2, avgQueueVeh: 5.8 },
    ],
    timeline: [
      { step: '1. Queued & Seed Locked', time: '06:40:01', tone: 'neutral' },
      { step: '2. SUMO TraCI Bound', time: '06:40:03', tone: 'neutral' },
      { step: '3. 3,600 Steps Executed', time: '06:41:18', tone: 'neutral' },
      { step: '4. Metrics Aggregated', time: '06:41:20', tone: 'success' },
    ],
    logs: [
      { timestamp: '06:40:01', level: 'INFO', message: 'Experiment EXP-208 initialized (seed=42, duration=3600s)' },
      { timestamp: '06:40:03', level: 'INFO', message: 'Loaded Tabular Q-Learning policy qtable_4way_v2.pkl' },
      { timestamp: '06:41:20', level: 'DONE', message: 'Illustrative summary metrics persisted for comparison' },
    ],
  },
  {
    id: 'EXP-207',
    name: 'GA Peak Timing Search',
    description:
      'Genetic Algorithm green-phase chromosome search minimizing weighted waiting time and queue length under rush-hour load.',
    controller_type: 'ga',
    controllerArtifact: 'ga_plan_gen50.json',
    scenario: 'rush_hour',
    intersection_id: 'INT-001',
    status: 'RUNNING',
    created_date: '2026-11-26',
    sumo_cfg: 'base_4way.sumocfg',
    seed: 42,
    simulation_duration: 3600,
    controller_params: {
      population_size: 40,
      generations: 50,
      mutation_rate: 0.08,
      crossover_rate: 0.8,
    },
    metrics: {
      avgWaitingTimeSec: 24.8,
      avgQueueVeh: 6.9,
      throughputVph: 1760,
      flowEfficiencyPct: 84.1,
    },
    telemetry: [
      { label: '00:00', avgWaitSec: 32.0, avgQueueVeh: 9.1 },
      { label: '10:00', avgWaitSec: 29.4, avgQueueVeh: 8.4 },
      { label: '20:00', avgWaitSec: 26.8, avgQueueVeh: 7.5 },
      { label: '30:00', avgWaitSec: 24.8, avgQueueVeh: 6.9 },
    ],
    timeline: [
      { step: '1. Queued & Seed Locked', time: '08:12:04', tone: 'neutral' },
      { step: '2. SUMO TraCI Bound', time: '08:12:07', tone: 'neutral' },
      { step: '3. Generation 32 / 50 Evaluating', time: '08:14:22', tone: 'primary' },
    ],
    logs: [
      { timestamp: '08:12:04', level: 'INFO', message: 'Experiment EXP-207 queued (seed=42, scenario=rush_hour)' },
      { timestamp: '08:12:07', level: 'INFO', message: 'Bound SUMO base_4way.sumocfg with GA optimizer' },
      { timestamp: '08:14:22', level: 'INFO', message: 'Illustrative worker evaluating generation 32/50' },
    ],
  },
  {
    id: 'EXP-206',
    name: 'Fixed-Time 4-Way Baseline',
    description:
      'Reference fixed-time controller (30s N/S, 25s E/W, 3s yellow, 2s all-red) under medium demand for fair comparison.',
    controller_type: 'fixed_time',
    controllerArtifact: 'fixed_30_25_baseline.json',
    scenario: 'medium',
    intersection_id: 'INT-001',
    status: 'COMPLETED',
    created_date: '2026-11-24',
    sumo_cfg: 'base_4way.sumocfg',
    seed: 42,
    simulation_duration: 3600,
    controller_params: {
      fixed_green_durations: [30, 30, 25, 25],
      yellow_interval: 3,
      clearance_interval: 2,
    },
    metrics: {
      avgWaitingTimeSec: 31.4,
      avgQueueVeh: 9.2,
      throughputVph: 1490,
      flowEfficiencyPct: 74.6,
    },
    telemetry: [
      { label: '00:00', avgWaitSec: 29.0, avgQueueVeh: 8.4 },
      { label: '10:00', avgWaitSec: 31.2, avgQueueVeh: 9.0 },
      { label: '20:00', avgWaitSec: 32.8, avgQueueVeh: 9.6 },
      { label: '30:00', avgWaitSec: 31.9, avgQueueVeh: 9.3 },
      { label: '40:00', avgWaitSec: 31.5, avgQueueVeh: 9.1 },
      { label: '50:00', avgWaitSec: 30.9, avgQueueVeh: 9.0 },
      { label: '60:00', avgWaitSec: 31.4, avgQueueVeh: 9.2 },
    ],
    timeline: [
      { step: '1. Queued & Seed Locked', time: '14:10:00', tone: 'neutral' },
      { step: '2. SUMO TraCI Bound', time: '14:10:02', tone: 'neutral' },
      { step: '3. 3,600 Steps Executed', time: '14:10:49', tone: 'neutral' },
      { step: '4. Metrics Aggregated', time: '14:10:51', tone: 'success' },
    ],
    logs: [
      { timestamp: '14:10:00', level: 'INFO', message: 'Experiment EXP-206 initialized (seed=42, baseline)' },
      { timestamp: '14:10:49', level: 'INFO', message: 'Completed 3,600 simulation steps with fixed cycle 65s' },
      { timestamp: '14:10:51', level: 'DONE', message: 'Baseline metrics stored for controller comparison' },
    ],
  },
  {
    id: 'EXP-205',
    name: 'GA Medium Demand Benchmark',
    description:
      'Genetic Algorithm optimized signal timing evaluated on INT-001 under identical medium demand and seed 42.',
    controller_type: 'ga',
    controllerArtifact: 'ga_medium_gen50.json',
    scenario: 'medium',
    intersection_id: 'INT-001',
    status: 'COMPLETED',
    created_date: '2026-11-23',
    sumo_cfg: 'base_4way.sumocfg',
    seed: 42,
    simulation_duration: 3600,
    controller_params: {
      population_size: 40,
      generations: 50,
      mutation_rate: 0.08,
      crossover_rate: 0.8,
    },
    metrics: {
      avgWaitingTimeSec: 23.6,
      avgQueueVeh: 6.4,
      throughputVph: 1795,
      flowEfficiencyPct: 85.2,
    },
    telemetry: [
      { label: '00:00', avgWaitSec: 28.4, avgQueueVeh: 7.9 },
      { label: '10:00', avgWaitSec: 26.2, avgQueueVeh: 7.1 },
      { label: '20:00', avgWaitSec: 24.5, avgQueueVeh: 6.6 },
      { label: '30:00', avgWaitSec: 23.9, avgQueueVeh: 6.5 },
      { label: '40:00', avgWaitSec: 23.4, avgQueueVeh: 6.3 },
      { label: '50:00', avgWaitSec: 23.8, avgQueueVeh: 6.4 },
      { label: '60:00', avgWaitSec: 23.6, avgQueueVeh: 6.4 },
    ],
    timeline: [
      { step: '1. Queued & Seed Locked', time: '11:20:10', tone: 'neutral' },
      { step: '2. SUMO TraCI Bound', time: '11:20:12', tone: 'neutral' },
      { step: '3. 3,600 Steps Executed', time: '11:21:14', tone: 'neutral' },
      { step: '4. Metrics Aggregated', time: '11:21:16', tone: 'success' },
    ],
    logs: [
      { timestamp: '11:20:10', level: 'INFO', message: 'Experiment EXP-205 initialized (seed=42, GA)' },
      { timestamp: '11:21:16', level: 'DONE', message: 'GA best plan [34s N/S, 28s E/W] evaluated cleanly' },
    ],
  },
  {
    id: 'EXP-204',
    name: 'Q-Learning High-Demand Stress Test',
    description:
      'Stress evaluation under high arterial demand; worker disconnected mid-run to illustrate NFR-03 error provenance.',
    controller_type: 'rl',
    controllerArtifact: 'qtable_peak_v1.pkl',
    scenario: 'high',
    intersection_id: 'SMP-104',
    status: 'FAILED',
    created_date: '2026-11-22',
    sumo_cfg: 'arterial_peak.sumocfg',
    seed: 108,
    simulation_duration: 3600,
    controller_params: {
      agent: 'tabular_q_learning',
      learning_rate: 0.12,
      discount_factor: 0.95,
      episodes: 150,
    },
    metrics: null,
    telemetry: [],
    timeline: [
      { step: '1. Queued & Seed Locked', time: '09:05:00', tone: 'neutral' },
      { step: '2. SUMO TraCI Bound', time: '09:05:02', tone: 'neutral' },
      { step: '3. Worker Terminated (Step 1,420)', time: '09:05:44', tone: 'error' },
    ],
    logs: [
      { timestamp: '09:05:00', level: 'INFO', message: 'Experiment EXP-204 initialized (seed=108, SMP-104)' },
      { timestamp: '09:05:44', level: 'ERROR', message: 'TraCI TCP socket closed unexpectedly at step 1,420 (illustrative)' },
    ],
  },
  {
    id: 'EXP-203',
    name: 'Off-Peak Fixed-Time Reference',
    description: 'Low-traffic baseline reference with seed 100 for quiet off-peak validation.',
    controller_type: 'fixed_time',
    controllerArtifact: 'fixed_25_20_offpeak.json',
    scenario: 'low',
    intersection_id: 'INT-001',
    status: 'COMPLETED',
    created_date: '2026-11-12',
    sumo_cfg: 'base_4way.sumocfg',
    seed: 100,
    simulation_duration: 1800,
    controller_params: {
      fixed_green_durations: [25, 25, 20, 20],
      yellow_interval: 3,
      clearance_interval: 2,
    },
    metrics: {
      avgWaitingTimeSec: 14.6,
      avgQueueVeh: 2.8,
      throughputVph: 620,
      flowEfficiencyPct: 92.8,
    },
    telemetry: [
      { label: '00:00', avgWaitSec: 13.8, avgQueueVeh: 2.5 },
      { label: '15:00', avgWaitSec: 15.1, avgQueueVeh: 3.0 },
      { label: '30:00', avgWaitSec: 14.6, avgQueueVeh: 2.8 },
    ],
    timeline: [
      { step: '1. Queued & Seed Locked', time: '16:00:00', tone: 'neutral' },
      { step: '2. SUMO TraCI Bound', time: '16:00:02', tone: 'neutral' },
      { step: '3. 1,800 Steps Executed', time: '16:00:29', tone: 'neutral' },
      { step: '4. Metrics Aggregated', time: '16:00:31', tone: 'success' },
    ],
    logs: [
      { timestamp: '16:00:00', level: 'INFO', message: 'Experiment EXP-203 initialized (seed=100, low traffic)' },
      { timestamp: '16:00:31', level: 'DONE', message: 'Off-peak reference evaluation complete' },
    ],
  },
  {
    id: 'EXP-202',
    name: 'Queued Rush-Hour Q-Learning Validation',
    description: 'Pending experiment awaiting worker slot; editable prior to execution per NFR-05.',
    controller_type: 'rl',
    controllerArtifact: 'qtable_rush_draft.pkl',
    scenario: 'rush_hour',
    intersection_id: 'SMP-104',
    status: 'PENDING',
    created_date: '2026-11-26',
    sumo_cfg: 'arterial_peak.sumocfg',
    seed: 77,
    simulation_duration: 3600,
    controller_params: {
      agent: 'tabular_q_learning',
      learning_rate: 0.1,
      discount_factor: 0.95,
      episodes: 250,
    },
    metrics: null,
    telemetry: [],
    timeline: [{ step: '1. Queued & Seed Locked', time: '09:30:00', tone: 'warning' }],
    logs: [
      { timestamp: '09:30:00', level: 'INFO', message: 'Experiment EXP-202 queued in frontend demo registry' },
    ],
  },
];
