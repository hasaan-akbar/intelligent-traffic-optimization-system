import { checkDatabaseConnection } from '../../config/database.js';
import { checkPythonRuntimeHealth } from '../ml-engine/pythonHealth.service.js';
import * as dashboardRepo from './dashboard.repository.js';

function getScopeForUser(user) {
  const isAdmin = user.role === 'admin';
  const isBroad = isAdmin || user.role === 'researcher';
  return {
    userId: isBroad ? null : user.id,
    includeUserCount: isAdmin,
  };
}

export async function getOverview(user, { range = 'all', limit = 5 } = {}) {
  const scope = getScopeForUser(user);
  const [counts, benchmarks, recentExperiments, latestOpt, recentActivity, dbHealth, mlHealth] =
    await Promise.all([
      dashboardRepo.getEntityCounts(scope),
      dashboardRepo.getControllerBenchmarks({ userId: scope.userId, range }),
      dashboardRepo.getRecentExperiments({ userId: scope.userId, limit }),
      dashboardRepo.getLatestOptimizationResults({ userId: scope.userId, limit }),
      dashboardRepo.getRecentActivity({ userId: scope.userId, limit }),
      checkDatabaseConnection(),
      checkPythonRuntimeHealth(),
    ]);

  const bestController = benchmarks.length > 0 ? benchmarks[0].controller_type : null;

  return {
    scope: scope.userId === null ? 'system' : 'personal',
    range,
    counts,
    best_controller: bestController,
    controller_benchmarks: benchmarks,
    recent_experiments: recentExperiments,
    latest_optimization: latestOpt,
    recent_activity: recentActivity,
    system_health: {
      database: dbHealth.connected ? 'connected' : 'disconnected',
      ml_engine_ready: Boolean(mlHealth?.ready),
      sumo_available: Boolean(mlHealth?.sumo_available),
    },
  };
}

export async function getStatistics(user, { range = 'all' } = {}) {
  const scope = getScopeForUser(user);
  const [counts, benchmarks] = await Promise.all([
    dashboardRepo.getEntityCounts(scope),
    dashboardRepo.getControllerBenchmarks({ userId: scope.userId, range }),
  ]);

  return {
    scope: scope.userId === null ? 'system' : 'personal',
    range,
    counts,
    controller_benchmarks: benchmarks,
  };
}

export async function getRecentActivity(user, { limit = 10 } = {}) {
  const scope = getScopeForUser(user);
  const [activities, recentExperiments] = await Promise.all([
    dashboardRepo.getRecentActivity({ userId: scope.userId, limit }),
    dashboardRepo.getRecentExperiments({ userId: scope.userId, limit }),
  ]);

  return {
    scope: scope.userId === null ? 'system' : 'personal',
    activities,
    recent_experiments: recentExperiments,
  };
}
