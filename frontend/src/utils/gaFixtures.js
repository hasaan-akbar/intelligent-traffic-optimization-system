/**
 * ITSOS Genetic Algorithm Optimization Illustrative Fixtures
 *
 * Strictly frontend-only illustrative data aligned with docs/SRS.md Section 6.5:
 * - Fitness function F = -(α·W̄ + β·Q̄) where higher (less negative) is better.
 * - Chromosome encodes permitted green durations while yellow and all-red
 *   clearance intervals remain strictly enforced safety constants (ISR-04).
 */

export const GA_INTERSECTIONS = [
  { id: 'INT-001', label: 'INT-001 · Four-Way SUMO Network' },
  { id: 'SMP-104', label: 'SMP-104 · Arterial Peak (Sample)' },
];

export const GA_SCENARIOS = [
  { value: 'low', label: 'Low Traffic Demand' },
  { value: 'medium', label: 'Medium Traffic · Balanced 4-Way' },
  { value: 'high', label: 'High Traffic · Peak Corridor' },
  { value: 'rush_hour', label: 'Rush Hour · Asymmetric Surge' },
];

export const GA_SELECTION_STRATEGIES = [
  { value: 'tournament', label: 'Tournament Selection (k=3)' },
  { value: 'roulette', label: 'Roulette Wheel' },
  { value: 'rank_elitism', label: 'Rank-Based Elitism' },
];

export const GA_FITNESS_FUNCTIONS = [
  {
    value: 'weighted_wait_queue',
    label: 'Minimize Avg. Wait + Queue — F = -(α·W̄ + β·Q̄)',
  },
  { value: 'throughput_priority', label: 'Maximize Corridor Throughput' },
  { value: 'balanced_delay', label: 'Multi-Objective (Delay & Queue Balance)' },
];

export const GA_PREVIEW_STATES = [
  { value: 'idle', label: 'Idle (Default)' },
  { value: 'running', label: 'Running (Illustrative)' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed (Illustrative)' },
  { value: 'failed', label: 'Failed (Worker Error)' },
];

export const GA_DEFAULT_CONFIG = {
  name: 'ga_4way_balanced_01',
  intersectionId: 'INT-001',
  scenario: 'medium',
  populationSize: 40,
  generations: 50,
  mutationRate: 0.08,
  crossoverRate: 0.85,
  selectionStrategy: 'tournament',
  fitnessFunction: 'weighted_wait_queue',
  simulationDuration: 3600,
};

export const GA_CONVERGENCE_SAMPLE = [
  { gen: 0, label: 'Gen 0', bestFitness: -28.4, avgFitness: -33.2 },
  { gen: 5, label: 'Gen 5', bestFitness: -25.1, avgFitness: -30.5 },
  { gen: 10, label: 'Gen 10', bestFitness: -22.6, avgFitness: -27.9 },
  { gen: 15, label: 'Gen 15', bestFitness: -21.0, avgFitness: -25.6 },
  { gen: 20, label: 'Gen 20', bestFitness: -19.8, avgFitness: -23.8 },
  { gen: 25, label: 'Gen 25', bestFitness: -19.1, avgFitness: -22.4 },
  { gen: 30, label: 'Gen 30', bestFitness: -18.5, avgFitness: -21.3 },
  { gen: 35, label: 'Gen 35', bestFitness: -18.1, avgFitness: -20.5 },
  { gen: 40, label: 'Gen 40', bestFitness: -17.9, avgFitness: -19.8 },
  { gen: 45, label: 'Gen 45', bestFitness: -17.7, avgFitness: -19.3 },
  { gen: 50, label: 'Gen 50', bestFitness: -17.6, avgFitness: -19.0 },
];

export const GA_DEFAULT_TIMING_PLAN = {
  nsGreen: 34,
  ewGreen: 28,
  yellow: 3,
  allRed: 2,
};

export const GA_DEFAULT_METRICS = {
  avgWaitingTime: 24.8,
  avgQueueLength: 7.2,
  throughput: 1760,
  avgTravelTime: 46.5,
};

export const GA_HISTORY_FIXTURES = [
  {
    id: 'ga-run-04',
    name: 'ga_4way_balanced_04',
    populationSize: 40,
    generations: 50,
    bestFitness: -17.6,
    avgFitness: -19.0,
    status: 'COMPLETED',
    date: '2026-11-24',
    timingPlan: { nsGreen: 34, ewGreen: 28, yellow: 3, allRed: 2 },
    metrics: { avgWaitingTime: 24.8, avgQueueLength: 7.2, throughput: 1760, avgTravelTime: 46.5 },
    convergence: GA_CONVERGENCE_SAMPLE,
  },
  {
    id: 'ga-run-02',
    name: 'ga_4way_rush_02',
    populationSize: 30,
    generations: 40,
    bestFitness: -21.4,
    avgFitness: -24.1,
    status: 'COMPLETED',
    date: '2026-11-23',
    timingPlan: { nsGreen: 40, ewGreen: 26, yellow: 3, allRed: 2 },
    metrics: { avgWaitingTime: 29.2, avgQueueLength: 9.8, throughput: 1940, avgTravelTime: 53.1 },
    convergence: GA_CONVERGENCE_SAMPLE.slice(0, 9).map((pt) => ({
      ...pt,
      bestFitness: Number((pt.bestFitness - 3.5).toFixed(1)),
      avgFitness: Number((pt.avgFitness - 4.0).toFixed(1)),
    })),
  },
  {
    id: 'ga-run-03',
    name: 'ga_4way_peak_03',
    populationSize: 60,
    generations: 80,
    bestFitness: null,
    avgFitness: null,
    status: 'FAILED',
    date: '2026-11-22',
    timingPlan: GA_DEFAULT_TIMING_PLAN,
    metrics: GA_DEFAULT_METRICS,
    convergence: GA_CONVERGENCE_SAMPLE.slice(0, 4),
  },
];
