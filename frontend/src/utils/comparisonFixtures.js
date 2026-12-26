/**
 * ITSOS Controller Comparison — Illustrative Sample Fixtures & Calculations
 *
 * Strictly grounded in docs/SRS.md (FR-12, WP-06, VAL-05, UC-05):
 * - Compares Fixed-Time (Baseline), Genetic Algorithm (GA), and
 *   Tabular Q-Learning (RL) under identical intersection, scenario, and seed.
 * - All figures are clearly labeled illustrative sample data prior to
 *   SUMO/TraCI & FastAPI evaluation integration.
 */

export const CONTROLLER_META = {
  fixed_time: {
    key: 'fixed_time',
    label: 'Fixed-Time',
    fullLabel: 'Fixed-Time (Baseline)',
    color: '#FBBF24',
    tone: 'warning',
    textClass: 'text-warning',
  },
  ga: {
    key: 'ga',
    label: 'Genetic Algorithm',
    fullLabel: 'Genetic Algorithm (GA)',
    color: '#2563EB',
    tone: 'primary',
    textClass: 'text-primary',
  },
  rl: {
    key: 'rl',
    label: 'Reinforcement Learning',
    fullLabel: 'Tabular Q-Learning (RL)',
    color: '#34D399',
    tone: 'success',
    textClass: 'text-success',
  },
};

export const CONTROLLER_KEYS = ['fixed_time', 'ga', 'rl'];

export const COMPARISON_INTERSECTIONS = [
  { id: 'INT-001', label: 'INT-001 · Four-Way SUMO Network' },
  { id: 'SMP-104', label: 'SMP-104 · Arterial Peak Sample' },
];

export const COMPARISON_SCENARIOS = [
  { value: 'low', label: 'Low Traffic' },
  { value: 'medium', label: 'Medium Traffic' },
  { value: 'high', label: 'High Traffic' },
  { value: 'rush_hour', label: 'Rush Hour' },
];

export const COMPARISON_METRICS_SCHEMA = [
  {
    key: 'avgWaitingTime',
    label: 'Average Waiting Time',
    tableLabel: 'Average Waiting Time (s/veh)',
    unit: 's',
    better: 'lower',
    decimals: 1,
    radarAxis: 'Low Wait',
  },
  {
    key: 'avgQueueLength',
    label: 'Average Queue Length',
    tableLabel: 'Average Queue Length (veh)',
    unit: 'veh',
    better: 'lower',
    decimals: 1,
    radarAxis: 'Low Queue',
  },
  {
    key: 'throughput',
    label: 'Vehicle Throughput',
    tableLabel: 'Vehicle Throughput (veh/hr)',
    unit: 'v/h',
    better: 'higher',
    decimals: 0,
    radarAxis: 'Throughput',
  },
  {
    key: 'avgTravelTime',
    label: 'Average Travel Time',
    tableLabel: 'Average Travel Time (s)',
    unit: 's',
    better: 'lower',
    decimals: 1,
    radarAxis: 'Fast Travel',
  },
  {
    key: 'avgSpeed',
    label: 'Average Vehicle Speed',
    tableLabel: 'Average Vehicle Speed (km/h)',
    unit: 'km/h',
    better: 'higher',
    decimals: 1,
    radarAxis: 'Avg Speed',
  },
];

/**
 * Comparable experiment bundles keyed by `${intersectionId}::${scenario}`.
 * Every bundle guarantees identical intersection, traffic scenario, duration, and seed (VAL-05).
 */
export const COMPARISON_BUNDLES = {
  'INT-001::medium': [
    {
      id: 'bundle-int001-medium-42',
      label: 'EXP-206 · EXP-205 · EXP-208 (Seed 42)',
      intersectionId: 'INT-001',
      scenario: 'medium',
      seed: 42,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-206', ga: 'EXP-205', rl: 'EXP-208' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 31.4,
          avgQueueLength: 9.5,
          throughput: 1490,
          avgTravelTime: 55.8,
          avgSpeed: 31.2,
        },
        ga: {
          avgWaitingTime: 24.8,
          avgQueueLength: 7.2,
          throughput: 1760,
          avgTravelTime: 44.9,
          avgSpeed: 39.4,
        },
        rl: {
          avgWaitingTime: 21.2,
          avgQueueLength: 5.8,
          throughput: 1895,
          avgTravelTime: 46.2,
          avgSpeed: 38.1,
        },
      },
    },
    {
      id: 'bundle-int001-medium-99',
      label: 'EXP-194 · EXP-195 · EXP-196 (Seed 99)',
      intersectionId: 'INT-001',
      scenario: 'medium',
      seed: 99,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-194', ga: 'EXP-195', rl: 'EXP-196' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 32.8,
          avgQueueLength: 9.8,
          throughput: 1465,
          avgTravelTime: 57.1,
          avgSpeed: 30.4,
        },
        ga: {
          avgWaitingTime: 24.2,
          avgQueueLength: 6.9,
          throughput: 1790,
          avgTravelTime: 44.1,
          avgSpeed: 40.0,
        },
        rl: {
          avgWaitingTime: 22.0,
          avgQueueLength: 6.1,
          throughput: 1860,
          avgTravelTime: 45.8,
          avgSpeed: 38.6,
        },
      },
    },
  ],
  'INT-001::low': [
    {
      id: 'bundle-int001-low-100',
      label: 'EXP-203 · EXP-191 · EXP-192 (Seed 100)',
      intersectionId: 'INT-001',
      scenario: 'low',
      seed: 100,
      durationSec: 1800,
      experimentIds: { fixed_time: 'EXP-203', ga: 'EXP-191', rl: 'EXP-192' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 14.6,
          avgQueueLength: 2.8,
          throughput: 620,
          avgTravelTime: 36.2,
          avgSpeed: 44.8,
        },
        ga: {
          avgWaitingTime: 13.8,
          avgQueueLength: 2.6,
          throughput: 635,
          avgTravelTime: 35.8,
          avgSpeed: 45.2,
        },
        rl: {
          avgWaitingTime: 14.1,
          avgQueueLength: 2.5,
          throughput: 640,
          avgTravelTime: 36.6,
          avgSpeed: 44.5,
        },
      },
    },
  ],
  'INT-001::high': [
    {
      id: 'bundle-int001-high-42',
      label: 'EXP-188 · EXP-189 · EXP-190 (Seed 42)',
      intersectionId: 'INT-001',
      scenario: 'high',
      seed: 42,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-188', ga: 'EXP-189', rl: 'EXP-190' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 44.6,
          avgQueueLength: 14.2,
          throughput: 1620,
          avgTravelTime: 74.0,
          avgSpeed: 24.5,
        },
        ga: {
          avgWaitingTime: 33.4,
          avgQueueLength: 10.6,
          throughput: 1940,
          avgTravelTime: 58.2,
          avgSpeed: 31.8,
        },
        rl: {
          avgWaitingTime: 29.8,
          avgQueueLength: 9.1,
          throughput: 2045,
          avgTravelTime: 59.5,
          avgSpeed: 31.1,
        },
      },
    },
  ],
  'INT-001::rush_hour': [
    {
      id: 'bundle-int001-rush-42',
      label: 'EXP-182 · EXP-207 · EXP-184 (Seed 42)',
      intersectionId: 'INT-001',
      scenario: 'rush_hour',
      seed: 42,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-182', ga: 'EXP-207', rl: 'EXP-184' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 58.2,
          avgQueueLength: 19.4,
          throughput: 1680,
          avgTravelTime: 91.5,
          avgSpeed: 19.6,
        },
        ga: {
          avgWaitingTime: 41.0,
          avgQueueLength: 13.8,
          throughput: 2080,
          avgTravelTime: 69.8,
          avgSpeed: 27.4,
        },
        rl: {
          avgWaitingTime: 37.6,
          avgQueueLength: 12.1,
          throughput: 2190,
          avgTravelTime: 71.2,
          avgSpeed: 26.8,
        },
      },
    },
  ],
  'SMP-104::medium': [
    {
      id: 'bundle-smp104-medium-42',
      label: 'EXP-176 · EXP-177 · EXP-178 (Seed 42)',
      intersectionId: 'SMP-104',
      scenario: 'medium',
      seed: 42,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-176', ga: 'EXP-177', rl: 'EXP-178' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 35.0,
          avgQueueLength: 11.0,
          throughput: 1520,
          avgTravelTime: 61.2,
          avgSpeed: 29.0,
        },
        ga: {
          avgWaitingTime: 26.4,
          avgQueueLength: 8.0,
          throughput: 1815,
          avgTravelTime: 48.6,
          avgSpeed: 36.8,
        },
        rl: {
          avgWaitingTime: 24.1,
          avgQueueLength: 7.1,
          throughput: 1885,
          avgTravelTime: 50.1,
          avgSpeed: 35.7,
        },
      },
    },
  ],
  'SMP-104::low': [
    {
      id: 'bundle-smp104-low-42',
      label: 'EXP-170 · EXP-171 · EXP-172 (Seed 42)',
      intersectionId: 'SMP-104',
      scenario: 'low',
      seed: 42,
      durationSec: 1800,
      experimentIds: { fixed_time: 'EXP-170', ga: 'EXP-171', rl: 'EXP-172' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 16.2,
          avgQueueLength: 3.1,
          throughput: 690,
          avgTravelTime: 38.4,
          avgSpeed: 42.6,
        },
        ga: {
          avgWaitingTime: 15.0,
          avgQueueLength: 2.9,
          throughput: 710,
          avgTravelTime: 37.9,
          avgSpeed: 43.2,
        },
        rl: {
          avgWaitingTime: 15.4,
          avgQueueLength: 2.8,
          throughput: 715,
          avgTravelTime: 38.6,
          avgSpeed: 42.5,
        },
      },
    },
  ],
  'SMP-104::high': [
    {
      id: 'bundle-smp104-high-108',
      label: 'EXP-166 · EXP-167 · EXP-168 (Seed 108)',
      intersectionId: 'SMP-104',
      scenario: 'high',
      seed: 108,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-166', ga: 'EXP-167', rl: 'EXP-168' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 48.8,
          avgQueueLength: 15.6,
          throughput: 1640,
          avgTravelTime: 79.4,
          avgSpeed: 22.8,
        },
        ga: {
          avgWaitingTime: 35.2,
          avgQueueLength: 11.4,
          throughput: 1980,
          avgTravelTime: 61.0,
          avgSpeed: 30.4,
        },
        rl: {
          avgWaitingTime: 32.9,
          avgQueueLength: 10.2,
          throughput: 2050,
          avgTravelTime: 62.6,
          avgSpeed: 29.8,
        },
      },
    },
  ],
  'SMP-104::rush_hour': [
    {
      id: 'bundle-smp104-rush-77',
      label: 'EXP-160 · EXP-161 · EXP-162 (Seed 77)',
      intersectionId: 'SMP-104',
      scenario: 'rush_hour',
      seed: 77,
      durationSec: 3600,
      experimentIds: { fixed_time: 'EXP-160', ga: 'EXP-161', rl: 'EXP-162' },
      metrics: {
        fixed_time: {
          avgWaitingTime: 63.4,
          avgQueueLength: 21.2,
          throughput: 1710,
          avgTravelTime: 96.8,
          avgSpeed: 18.2,
        },
        ga: {
          avgWaitingTime: 44.8,
          avgQueueLength: 15.1,
          throughput: 2110,
          avgTravelTime: 73.5,
          avgSpeed: 25.9,
        },
        rl: {
          avgWaitingTime: 41.2,
          avgQueueLength: 13.6,
          throughput: 2215,
          avgTravelTime: 75.0,
          avgSpeed: 25.4,
        },
      },
    },
  ],
};

export function getBundlesForCondition(intersectionId, scenario) {
  return COMPARISON_BUNDLES[`${intersectionId}::${scenario}`] || COMPARISON_BUNDLES['INT-001::medium'];
}

export function getScenarioComparisonSeries(intersectionId) {
  return COMPARISON_SCENARIOS.map((sc) => {
    const bundle = getBundlesForCondition(intersectionId, sc.value)[0];
    return {
      scenario: sc.label,
      fixed_time: bundle.metrics.fixed_time.avgWaitingTime,
      ga: bundle.metrics.ga.avgWaitingTime,
      rl: bundle.metrics.rl.avgWaitingTime,
    };
  });
}

export function findBestControllerForMetric(bundleMetrics, metricSchema, activeControllers) {
  if (!activeControllers || activeControllers.length === 0) return null;
  let bestKey = activeControllers[0];
  let bestVal = bundleMetrics[bestKey][metricSchema.key];

  for (let i = 1; i < activeControllers.length; i += 1) {
    const key = activeControllers[i];
    const val = bundleMetrics[key][metricSchema.key];
    if (metricSchema.better === 'lower' ? val < bestVal : val > bestVal) {
      bestKey = key;
      bestVal = val;
    }
  }
  return { controllerKey: bestKey, value: bestVal };
}

/**
 * Computes signed percentage delta vs Fixed-Time baseline.
 * For lower-is-better metrics (wait/queue/travel), negative % indicates improvement.
 * For higher-is-better metrics (throughput/speed), positive % indicates improvement.
 */
export function computePercentDeltaVsBaseline(value, baselineValue) {
  if (!baselineValue) return 0;
  return ((value - baselineValue) / baselineValue) * 100;
}

export function formatSignedDelta(delta) {
  const rounded = delta.toFixed(1);
  return delta > 0 ? `+${rounded}%` : `${rounded}%`;
}

/**
 * Builds 0-100 normalized Radar chart data (outer ring = stronger performance).
 */
export function buildRadarProfileData(bundleMetrics, activeControllers) {
  return COMPARISON_METRICS_SCHEMA.map((metric) => {
    const values = CONTROLLER_KEYS.map((k) => bundleMetrics[k][metric.key]);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);

    const row = { axis: metric.radarAxis };
    activeControllers.forEach((ctrlKey) => {
      const val = bundleMetrics[ctrlKey][metric.key];
      let score = 75;
      if (metric.better === 'lower') {
        score = maxVal > 0 ? Math.round((minVal / val) * 95) : 75;
      } else {
        score = maxVal > 0 ? Math.round((val / maxVal) * 95) : 75;
      }
      row[ctrlKey] = Math.min(100, Math.max(25, score));
    });
    return row;
  });
}

export function buildComparisonCsv(bundle, activeControllers) {
  const headers = [
    'Performance Metric',
    'Fixed-Time',
    'Genetic Algorithm',
    'Reinforcement Learning',
    'Best Performing Controller',
    'Intersection',
    'Scenario',
    'Seed',
  ];

  const rows = COMPARISON_METRICS_SCHEMA.map((metric) => {
    const best = findBestControllerForMetric(bundle.metrics, metric, activeControllers);
    const fmt = (key) =>
      activeControllers.includes(key)
        ? metric.decimals === 0
          ? String(bundle.metrics[key][metric.key])
          : bundle.metrics[key][metric.key].toFixed(metric.decimals)
        : 'Excluded';

    return [
      metric.tableLabel,
      fmt('fixed_time'),
      fmt('ga'),
      fmt('rl'),
      best ? CONTROLLER_META[best.controllerKey].label : 'N/A',
      bundle.intersectionId,
      bundle.scenario,
      String(bundle.seed),
    ];
  });

  return [headers, ...rows]
    .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
