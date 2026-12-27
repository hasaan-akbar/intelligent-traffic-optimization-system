import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiRateLimiter } from './middleware/rateLimit.middleware.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { createExperimentsRouter } from './modules/experiments/experiments.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createIntersectionsRouter } from './modules/intersections/intersections.routes.js';
import { createMlEngineRouter } from './modules/ml-engine/mlEngine.routes.js';
import { createOptimizationRouter } from './modules/optimization/optimization.routes.js';
import { createReportsRouter } from './modules/reports/reports.routes.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import { createVideosRouter } from './modules/videos/videos.routes.js';
import { logger } from './utils/logger.js';

export function createApp({
  healthDeps = {},
  mlEngineDeps = {},
  enableRateLimit = env.NODE_ENV !== 'test',
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info('HTTP request completed', {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        duration_ms: Date.now() - start,
      });
    });
    next();
  });

  if (enableRateLimit) {
    app.use('/api', apiRateLimiter);
  }

  // Mounted API routes
  app.use('/api/health', createHealthRouter(healthDeps));
  app.use('/api/auth', createAuthRouter({ enableRateLimit }));
  app.use('/api/users', createUsersRouter());
  app.use('/api/ml', createMlEngineRouter(mlEngineDeps));
  app.use('/api/dashboard', createDashboardRouter());
  app.use('/api/intersections', createIntersectionsRouter());
  app.use('/api/videos', createVideosRouter());
  app.use('/api/experiments', createExperimentsRouter());
  app.use('/api/optimization', createOptimizationRouter());
  app.use('/api/reports', createReportsRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
