import fs from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { checkDatabaseConnection } from '../../config/database.js';
import { PATHS } from '../../config/paths.js';
import { sendSuccess } from '../../utils/response.js';
import { checkPythonRuntimeHealth } from '../ml-engine/pythonHealth.service.js';

async function checkAccess(targetPath, mode) {
  try {
    await fs.access(targetPath, mode);
    return true;
  } catch {
    return false;
  }
}

export function createHealthController({
  dbChecker = checkDatabaseConnection,
  pythonHealthChecker = checkPythonRuntimeHealth,
  paths = PATHS,
} = {}) {
  return async function getHealth(_req, res, next) {
    try {
      const [dbStatus, pythonHealth, uploadsWritable, jobsWritable, reportsWritable] =
        await Promise.all([
          dbChecker(),
          pythonHealthChecker(),
          checkAccess(paths.uploadsVideosDir, fsConstants.W_OK),
          checkAccess(paths.jobsDir, fsConstants.W_OK),
          checkAccess(paths.reportsDir, fsConstants.W_OK),
        ]);

      const storageReady = uploadsWritable && jobsWritable && reportsWritable;
      const pythonReady = Boolean(pythonHealth?.ready);
      const allHealthy = dbStatus.connected && pythonReady && storageReady;

      const payload = {
        status: allHealthy ? 'ok' : 'degraded',
        uptime_s: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        dependencies: {
          database: dbStatus.connected ? 'connected' : 'disconnected',
          python_ml_runtime: pythonReady ? 'available' : 'unavailable',
          ml_engine: {
            ready: pythonReady,
            python_version: pythonHealth?.python_version ?? null,
            traffic_ml_importable: Boolean(pythonHealth?.traffic_ml_importable),
            sumo_available: Boolean(pythonHealth?.sumo_available),
          },
          storage: {
            ready: storageReady,
            uploads_videos: uploadsWritable,
            jobs: jobsWritable,
            reports: reportsWritable,
          },
        },
      };

      if (!dbStatus.connected) {
        return res.status(503).json({
          success: false,
          detail: 'Database connection is unavailable',
          error_code: 'SERVICE_UNAVAILABLE',
          status: 503,
          data: payload,
        });
      }

      if (!allHealthy) {
        return res.status(503).json({
          success: false,
          detail: 'One or more required backend dependencies are unavailable',
          error_code: 'SERVICE_UNAVAILABLE',
          status: 503,
          data: payload,
        });
      }

      return sendSuccess(res, payload, 'ITSOS backend is healthy', 200);
    } catch (err) {
      return next(err);
    }
  };
}
