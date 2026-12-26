/**
 * ITSOS Reinforcement Learning Training — Illustrative Frontend-Only Fixtures
 *
 * Strictly grounded in docs/SRS.md Section 6.4 (WP-04, FR-09, UC-03):
 * - Primary agent: Tabular Q-Learning over discretized traffic state space.
 * - Optional extension: Deep Q-Network (DQN).
 * - Reward formulation: r_t = -(alpha * Q_t + beta * W_t).
 *
 * All curves, metrics, logs, and policies below are clearly labeled illustrative
 * sample data for frontend UI verification prior to backend/SUMO integration.
 */

export const RL_DEFAULT_CONFIG = {
  trainingName: 'rl_qlearn_4way_01',
  intersectionId: 'INT-001',
  scenario: 'medium',
  agentType: 'tabular_q_learning',
  learningRate: 0.1,
  discountFactor: 0.95,
  explorationRate: 0.15,
  episodes: 200,
  maxStepsPerEpisode: 3600,
  rewardPreset: 'balanced',
  alphaQueueWeight: 0.5,
  betaWaitWeight: 0.5,
};

export const RL_INTERSECTIONS = [
  {
    id: 'INT-001',
    label: 'INT-001 · Four-Way SUMO Network (base_4way.net.xml)',
    networkFile: 'base_4way.net.xml',
  },
  {
    id: 'SMP-104',
    label: 'SMP-104 · Arterial Peak Sample (arterial_peak.net.xml)',
    networkFile: 'arterial_peak.net.xml',
  },
];

export const RL_SCENARIOS = [
  { value: 'low', label: 'Low Traffic' },
  { value: 'medium', label: 'Medium Traffic' },
  { value: 'high', label: 'High Traffic' },
  { value: 'rush_hour', label: 'Rush Hour' },
];

export const RL_AGENT_TYPES = [
  {
    value: 'tabular_q_learning',
    label: 'Tabular Q-Learning (SRS Primary)',
    shortLabel: 'Tabular Q-Learning',
  },
  {
    value: 'dqn',
    label: 'Deep Q-Network (DQN · SRS Optional Extension)',
    shortLabel: 'DQN (Extension)',
  },
];

export const RL_REWARD_PRESETS = [
  {
    value: 'balanced',
    label: 'Balanced Penalty · r_t = -(0.5·Q_t + 0.5·W_t)',
    alpha: 0.5,
    beta: 0.5,
  },
  {
    value: 'queue_priority',
    label: 'Queue Priority · r_t = -(0.6·Q_t + 0.4·W_t)',
    alpha: 0.6,
    beta: 0.4,
  },
  {
    value: 'wait_priority',
    label: 'Delay Priority · r_t = -(0.4·Q_t + 0.6·W_t)',
    alpha: 0.4,
    beta: 0.6,
  },
  {
    value: 'custom',
    label: 'Custom Weights · r_t = -(α·Q_t + β·W_t)',
    alpha: null,
    beta: null,
  },
];

export const RL_PREVIEW_STATES = {
  idle: {
    key: 'idle',
    label: 'Idle (Default)',
    badgeLabel: 'Idle · Ready to train',
    statusCell: 'Idle',
    tone: 'neutral',
    dotClass: 'bg-outline',
    episodeFraction: 0,
    currentReward: null,
    bestReward: null,
    avgReward: null,
    errorMessage: '',
  },
  training: {
    key: 'training',
    label: 'Training (Ep 128/200)',
    badgeLabel: 'Training · Active Demo',
    statusCell: 'Training',
    tone: 'primary',
    dotClass: 'bg-primary animate-pulse',
    episodeFraction: 0.64,
    currentReward: -152.6,
    bestReward: -141.0,
    avgReward: -178.4,
    errorMessage: '',
  },
  paused: {
    key: 'paused',
    label: 'Paused',
    badgeLabel: 'Paused · Checkpoint Held',
    statusCell: 'Paused',
    tone: 'warning',
    dotClass: 'bg-warning',
    episodeFraction: 0.64,
    currentReward: -152.6,
    bestReward: -141.0,
    avgReward: -178.4,
    errorMessage: '',
  },
  completed: {
    key: 'completed',
    label: 'Completed (Illustrative)',
    badgeLabel: 'Completed · Illustrative Sample',
    statusCell: 'Completed',
    tone: 'success',
    dotClass: 'bg-success',
    episodeFraction: 1,
    currentReward: -139.2,
    bestReward: -138.4,
    avgReward: -154.1,
    errorMessage: '',
  },
  failed: {
    key: 'failed',
    label: 'Failed (Worker Error)',
    badgeLabel: 'Failed · TraCI Socket Lost',
    statusCell: 'Failed',
    tone: 'error',
    dotClass: 'bg-error',
    episodeFraction: 0.21,
    currentReward: -312.0,
    bestReward: -245.8,
    avgReward: -289.5,
    errorMessage:
      'Illustrative failure state: TraCI worker lost connection to SUMO at step 1,420 (NFR-03). Adjust parameters or click Retry to reset and restart the demo.',
  },
};

export const RL_TRAINING_CURVE_SAMPLE = [
  { episode: 1, label: 'Ep 1', episodeReward: -468.0, averageReward: -468.0, durationSteps: 3600, avgWaitSec: 54.2 },
  { episode: 20, label: 'Ep 20', episodeReward: -396.4, averageReward: -424.8, durationSteps: 3480, avgWaitSec: 48.6 },
  { episode: 40, label: 'Ep 40', episodeReward: -348.2, averageReward: -376.5, durationSteps: 3340, avgWaitSec: 43.1 },
  { episode: 60, label: 'Ep 60', episodeReward: -284.5, averageReward: -322.0, durationSteps: 3190, avgWaitSec: 38.4 },
  { episode: 80, label: 'Ep 80', episodeReward: -252.8, averageReward: -278.6, durationSteps: 3020, avgWaitSec: 33.9 },
  { episode: 100, label: 'Ep 100', episodeReward: -206.4, averageReward: -236.2, durationSteps: 2890, avgWaitSec: 29.7 },
  { episode: 120, label: 'Ep 120', episodeReward: -178.0, averageReward: -198.5, durationSteps: 2780, avgWaitSec: 26.8 },
  { episode: 140, label: 'Ep 140', episodeReward: -162.4, averageReward: -175.4, durationSteps: 2690, avgWaitSec: 24.5 },
  { episode: 160, label: 'Ep 160', episodeReward: -151.8, averageReward: -161.2, durationSteps: 2620, avgWaitSec: 22.9 },
  { episode: 180, label: 'Ep 180', episodeReward: -144.6, averageReward: -152.6, durationSteps: 2570, avgWaitSec: 21.8 },
  { episode: 200, label: 'Ep 200', episodeReward: -138.4, averageReward: -146.1, durationSteps: 2540, avgWaitSec: 21.2 },
];

export const RL_DEFAULT_PERFORMANCE = {
  policyName: 'qtable_4way_v2.pkl',
  waitingTimeSec: 21.2,
  avgQueueVeh: 5.8,
  throughputVph: 1895,
  flowEfficiencyPct: 88.4,
};

export const RL_TRAINED_POLICIES = [
  {
    id: 'POL-201',
    policyName: 'qtable_4way_v2.pkl',
    agentType: 'Tabular Q-Learning',
    intersectionId: 'INT-001',
    scenario: 'medium',
    episodes: 200,
    bestReward: -138.4,
    trainingDate: '2026-11-24',
    status: 'Ready (Sample)',
    statusTone: 'success',
    metrics: {
      waitingTimeSec: 21.2,
      avgQueueVeh: 5.8,
      throughputVph: 1895,
      flowEfficiencyPct: 88.4,
    },
    curveOffset: 0,
  },
  {
    id: 'POL-198',
    policyName: 'qtable_peak_v1.pkl',
    agentType: 'Tabular Q-Learning',
    intersectionId: 'SMP-104',
    scenario: 'rush_hour',
    episodes: 150,
    bestReward: -164.2,
    trainingDate: '2026-11-22',
    status: 'Archived',
    statusTone: 'neutral',
    metrics: {
      waitingTimeSec: 26.8,
      avgQueueVeh: 7.4,
      throughputVph: 1740,
      flowEfficiencyPct: 82.1,
    },
    curveOffset: -24,
  },
  {
    id: 'POL-193',
    policyName: 'dqn_corridor_ext_v1.pt',
    agentType: 'DQN (Extension)',
    intersectionId: 'INT-001',
    scenario: 'high',
    episodes: 300,
    bestReward: -149.6,
    trainingDate: '2026-11-19',
    status: 'Ready (Sample)',
    statusTone: 'primary',
    metrics: {
      waitingTimeSec: 23.4,
      avgQueueVeh: 6.3,
      throughputVph: 1842,
      flowEfficiencyPct: 85.9,
    },
    curveOffset: -11,
  },
];

export const RL_INITIAL_LOGS = [
  {
    id: 'log-1',
    timestamp: '07:07:01',
    level: 'INFO',
    message: 'Initialized Tabular Q-Learning demo config (α=0.10, γ=0.95, ε=0.15)',
  },
  {
    id: 'log-2',
    timestamp: '07:07:03',
    level: 'INFO',
    message: 'Bound target network INT-001 (base_4way.net.xml · Medium Traffic)',
  },
  {
    id: 'log-3',
    timestamp: '07:07:05',
    level: 'READY',
    message: 'Frontend demo is idle. Click Start Training to preview episode progression.',
  },
];
