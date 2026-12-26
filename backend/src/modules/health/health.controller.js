import fs from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { checkDatabaseConnection } from '../../config/database.js';
import { PATHS } from '../../config/paths.js';
import { sendSuccess } from '../../utils/response.js';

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
  paths = PATHS,
} = {}) {
  return async function getHealth(_req, res, next) {
    try {
      const [dbStatus, pythonAvailable, uploadsWritable, jobsWritable, reportsWritable] =
        await Promise.all([
          dbChecker(),
          checkAccess(paths.pythonExecutable, fsConstants.F_OK),
          checkAccess(paths.uploadsVideosDir, fsConstants.W_OK),
          checkAccess(paths.jobsDir, fsConstants.W_OK),
          checkAccess(paths.reportsDir, fsConstants.W_OK),
        ]);

      const storageReady = uploadsWritable && jobsWritable && reportsWritable;
      const allHealthy = dbStatus.connected && pythonAvailable && storageReady;

      const payload = {
        status: allHealthy ? 'ok' : 'degraded',
        uptime_s: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        dependencies: {
          database: dbStatus.connected ? 'connected' : 'disconnected',
          python_ml_runtime: pythonAvailable ? 'available' : 'missing',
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
