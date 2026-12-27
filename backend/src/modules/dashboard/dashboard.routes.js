import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as dashboardController from './dashboard.controller.js';
import { dashboardRangeSchema } from './dashboard.schema.js';

export function createDashboardRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/overview', validate({ query: dashboardRangeSchema }), dashboardController.overview);
  router.get('/summary', validate({ query: dashboardRangeSchema }), dashboardController.overview);
  router.get('/statistics', validate({ query: dashboardRangeSchema }), dashboardController.statistics);
  router.get(
    '/recent-activity',
    validate({ query: dashboardRangeSchema }),
    dashboardController.recentActivity
  );

  return router;
}

export default createDashboardRouter;
