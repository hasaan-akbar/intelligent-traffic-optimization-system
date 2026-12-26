/**
 * ITSOS Intersections Illustrative Fixtures
 *
 * Strictly distinguishes the single real repository SUMO network (INT-001,
 * referencing simulation/networks/four_way_intersection/intersection.sumocfg)
 * from clearly labeled illustrative sample records used to demonstrate table
 * filtering, sorting, and pagination without modifying SUMO files or backend DB.
 */

export const SIGNAL_CONFIG_OPTIONS = [
  { value: 'fixed_time', label: '4-Phase Fixed-Time (Baseline)' },
  { value: 'ga', label: 'Genetic Algorithm (GA) Phase Timing' },
  { value: 'rl', label: 'Tabular Q-Learning Adaptive (TraCI)' },
];

export const OPERATIONAL_STATUS_OPTIONS = ['Active', 'Congested', 'Inactive'];

export const TRAFFIC_DENSITY_OPTIONS = ['Low', 'Moderate', 'High'];

export const DEFAULT_FOUR_WAY_PHASES = [
  { id: 'P1', movements: 'N/S Through & Right', greenSeconds: 30, yellowSeconds: 3, clearanceSeconds: 2 },
  { id: 'P2', movements: 'N/S Protected Left', greenSeconds: 15, yellowSeconds: 3, clearanceSeconds: 2 },
  { id: 'P3', movements: 'E/W Through & Right', greenSeconds: 30, yellowSeconds: 3, clearanceSeconds: 2 },
  { id: 'P4', movements: 'E/W Protected Left', greenSeconds: 15, yellowSeconds: 3, clearanceSeconds: 2 },
];

export const DEFAULT_FOUR_WAY_APPROACHES = [
  {
    direction: 'North',
    edgeId: 'N_in',
    lanes: 3,
    allocation: 'Left-turn · Through · Through/Right',
    lengthMeters: 250,
  },
  {
    direction: 'South',
    edgeId: 'S_in',
    lanes: 3,
    allocation: 'Left-turn · Through · Through/Right',
    lengthMeters: 250,
  },
  {
    direction: 'East',
    edgeId: 'E_in',
    lanes: 3,
    allocation: 'Left-turn · Through · Through/Right',
    lengthMeters: 250,
  },
  {
    direction: 'West',
    edgeId: 'W_in',
    lanes: 3,
    allocation: 'Left-turn · Through · Through/Right',
    lengthMeters: 250,
  },
];

export const INITIAL_INTERSECTIONS = [
  {
    id: 'INT-001',
    name: 'Four-Way SUMO Network',
    description:
      'Standardized four-way signalized intersection modeled in SUMO with North, South, East, and West approaches for Fixed-Time, Tabular Q-Learning, and Genetic Algorithm controller evaluation.',
    networkConfigPath: 'simulation/networks/four_way_intersection/intersection.sumocfg',
    netFile: 'intersection.net.xml',
    tlsId: 'J0',
    approachesCount: 4,
    density: 'Moderate',
    controllerType: 'fixed_time',
    status: 'Active',
    lastUpdated: '2026-11-25 06:40',
    isProjectSumo: true,
    isIllustrative: false,
    speedLimit: '13.89 m/s (50 km/h)',
    phases: DEFAULT_FOUR_WAY_PHASES,
    approaches: DEFAULT_FOUR_WAY_APPROACHES,
  },
  {
    id: 'SMP-104',
    name: 'Arterial Peak Demand (Sample)',
    description:
      'Illustrative high-volume rush-hour profile demonstrating congested queue monitoring and GA phase timing optimization.',
    networkConfigPath: 'simulation/configs/high_traffic.sumocfg',
    netFile: 'sample_peak_demand.net.xml',
    tlsId: 'J1 (Sample)',
    approachesCount: 4,
    density: 'High',
    controllerType: 'ga',
    status: 'Congested',
    lastUpdated: '2026-11-24 18:15',
    isProjectSumo: false,
    isIllustrative: true,
    speedLimit: '13.89 m/s (50 km/h)',
    phases: [
      { id: 'P1', movements: 'N/S Through & Right', greenSeconds: 35, yellowSeconds: 3, clearanceSeconds: 2 },
      { id: 'P2', movements: 'N/S Protected Left', greenSeconds: 20, yellowSeconds: 3, clearanceSeconds: 2 },
      { id: 'P3', movements: 'E/W Through & Right', greenSeconds: 30, yellowSeconds: 3, clearanceSeconds: 2 },
      { id: 'P4', movements: 'E/W Protected Left', greenSeconds: 15, yellowSeconds: 3, clearanceSeconds: 2 },
    ],
    approaches: DEFAULT_FOUR_WAY_APPROACHES,
  },
  {
    id: 'SMP-109',
    name: 'Off-Peak Standby Baseline (Sample)',
    description:
      'Illustrative low-demand scenario configured in standby mode for baseline delay and completion-rate checks.',
    networkConfigPath: 'simulation/configs/low_traffic.sumocfg',
    netFile: 'sample_offpeak.net.xml',
    tlsId: 'J2 (Sample)',
    approachesCount: 4,
    density: 'Low',
    controllerType: '',
    status: 'Inactive',
    lastUpdated: '2026-11-22 09:05',
    isProjectSumo: false,
    isIllustrative: true,
    speedLimit: '11.11 m/s (40 km/h)',
    phases: DEFAULT_FOUR_WAY_PHASES,
    approaches: DEFAULT_FOUR_WAY_APPROACHES,
  },
  {
    id: 'SMP-112',
    name: 'Adaptive RL Corridor Node (Sample)',
    description:
      'Illustrative medium-density scenario evaluating Tabular Q-Learning adaptive signal switching under TraCI phase constraints.',
    networkConfigPath: 'simulation/configs/medium_traffic.sumocfg',
    netFile: 'sample_rl_corridor.net.xml',
    tlsId: 'J3 (Sample)',
    approachesCount: 4,
    density: 'Moderate',
    controllerType: 'rl',
    status: 'Active',
    lastUpdated: '2026-11-21 14:30',
    isProjectSumo: false,
    isIllustrative: true,
    speedLimit: '13.89 m/s (50 km/h)',
    phases: DEFAULT_FOUR_WAY_PHASES,
    approaches: DEFAULT_FOUR_WAY_APPROACHES,
  },
];
