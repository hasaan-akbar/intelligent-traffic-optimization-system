/**
 * ITSOS Traffic Simulation Illustrative Fixtures
 *
 * Frontend-only preview presets and metadata for the Traffic Simulation UI.
 * Does NOT execute SUMO or TraCI — live simulation runs will connect via
 * FastAPI (POST /api/experiments & POST /api/experiments/{id}/run) in a later phase.
 */

export const SIMULATION_INTERSECTIONS = [
  {
    id: 'INT-001',
    label: 'INT-001 · Four-Way SUMO Network',
    sumoConfig: 'simulation/networks/four_way_intersection/intersection.sumocfg',
  },
  {
    id: 'SMP-104',
    label: 'SMP-104 · Arterial Peak (Sample)',
    sumoConfig: 'simulation/configs/high_traffic.sumocfg',
  },
];

export const SIMULATION_SCENARIOS = [
  { value: 'low', label: 'Low Traffic · Off-Peak Flow' },
  { value: 'medium', label: 'Medium Traffic · Balanced 4-Way' },
  { value: 'high', label: 'High Traffic · Peak Demand' },
  { value: 'rush_hour', label: 'Rush Hour · Asymmetric Surge' },
];

export const SIMULATION_CONTROLLERS = [
  { value: 'fixed_time', label: 'Fixed-Time (Baseline)' },
  { value: 'ga', label: 'Genetic Algorithm (GA)' },
  { value: 'rl', label: 'Reinforcement Learning (Tabular Q-Learning)' },
];

export const TRAFFIC_DENSITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export const SIMULATION_SPEEDS = [
  { value: '0.5x', label: '0.5x', multiplier: 0.5 },
  { value: '1.0x', label: '1.0x', multiplier: 1 },
  { value: '2.0x', label: '2.0x', multiplier: 2 },
  { value: '5.0x', label: '5.0x', multiplier: 5 },
  { value: '10.0x', label: '10.0x', multiplier: 10 },
];

export const PREVIEW_STATE_OPTIONS = [
  { value: 'idle', label: 'Idle (Default)' },
  { value: 'running', label: 'Running (Illustrative)' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed (Worker Error)' },
];

export const DEFAULT_SIMULATION_CONFIG = {
  name: 'sim_4way_ga_medium_01',
  intersectionId: 'INT-001',
  scenario: 'medium',
  density: 'medium',
  sumoConfig: 'simulation/networks/four_way_intersection/intersection.sumocfg',
  controllerType: 'ga',
  duration: 3600,
  seed: 42,
};

export const DENSITY_PROFILES = {
  low: { activeBase: 8, waitBase: 14.2, speedBase: 43.5, throughputBase: 920, queueScale: 0.6 },
  medium: { activeBase: 15, waitBase: 23.4, speedBase: 36.8, throughputBase: 1760, queueScale: 1.0 },
  high: { activeBase: 24, waitBase: 34.6, speedBase: 26.4, throughputBase: 2180, queueScale: 1.5 },
};

export function buildIllustrativeLanes(phase, density = 'medium', status = 'idle') {
  if (status === 'idle' || status === 'failed') {
    return [
      { laneId: 'N_in_0', approach: 'North', vehicles: 0, queue: 0, avgSpeed: 0, signal: 'red' },
      { laneId: 'S_in_0', approach: 'South', vehicles: 0, queue: 0, avgSpeed: 0, signal: 'red' },
      { laneId: 'W_in_0', approach: 'West', vehicles: 0, queue: 0, avgSpeed: 0, signal: 'red' },
      { laneId: 'E_in_0', approach: 'East', vehicles: 0, queue: 0, avgSpeed: 0, signal: 'red' },
    ];
  }

  if (status === 'completed') {
    return [
      { laneId: 'N_in_0', approach: 'North', vehicles: 0, queue: 0, avgSpeed: 42.1, signal: 'green' },
      { laneId: 'S_in_0', approach: 'South', vehicles: 0, queue: 0, avgSpeed: 41.4, signal: 'green' },
      { laneId: 'W_in_0', approach: 'West', vehicles: 0, queue: 0, avgSpeed: 36.8, signal: 'red' },
      { laneId: 'E_in_0', approach: 'East', vehicles: 0, queue: 0, avgSpeed: 37.2, signal: 'red' },
    ];
  }

  const profile = DENSITY_PROFILES[density] || DENSITY_PROFILES.medium;
  const scale = profile.queueScale;

  const nsSignal = phase === 'ns' ? 'green' : phase === 'ns_yellow' ? 'yellow' : 'red';
  const ewSignal = phase === 'ew' ? 'green' : phase === 'ew_yellow' ? 'yellow' : 'red';

  const makeLane = (laneId, approach, signal, baseVehicles, baseQueue) => {
    const vehicles = Math.max(1, Math.round(baseVehicles * scale));
    const queue = signal === 'green' ? 0 : Math.max(1, Math.round(baseQueue * scale));
    const avgSpeed =
      signal === 'green'
        ? Number((profile.speedBase + 6.8).toFixed(1))
        : signal === 'yellow'
          ? 18.4
          : Number(Math.max(3.2, 7.5 - scale * 2.2).toFixed(1));
    return { laneId, approach, vehicles, queue, avgSpeed, signal };
  };

  return [
    makeLane('N_in_0', 'North', nsSignal, 3, 4),
    makeLane('S_in_0', 'South', nsSignal, 3, 3),
    makeLane('W_in_0', 'West', ewSignal, 5, 5),
    makeLane('E_in_0', 'East', ewSignal, 4, 4),
  ];
}
