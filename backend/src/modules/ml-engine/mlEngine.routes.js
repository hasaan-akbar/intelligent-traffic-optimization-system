import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { createMlEngineController } from './mlEngine.controller.js';
import {
  compareControllersSchema,
  evaluateControllerSchema,
  gaOptimizeSchema,
  jobIdParamSchema,
  listJobsQuerySchema,
  rlOptimizeSchema,
  trafficAnalyzeSchema,
} from './mlEngine.schema.js';
import { defaultMlEngineService } from './mlEngine.service.js';

export function createMlEngineRouter({ service = defaultMlEngineService } = {}) {
  const router = Router();
  const controller = createMlEngineController(service);
  const authorizedRoles = requireRole('registered_user', 'researcher', 'admin');

  router.use(requireAuth);

  router.get('/health', controller.health);
  router.get('/capabilities', controller.capabilities);

  router.post(
    '/traffic/analyze',
    authorizedRoles,
    validate({ body: trafficAnalyzeSchema }),
    controller.analyzeTraffic
  );
  router.post(
    '/optimization/ga',
    authorizedRoles,
    validate({ body: gaOptimizeSchema }),
    controller.optimizeGa
  );
  router.post(
    '/optimization/rl',
    authorizedRoles,
    validate({ body: rlOptimizeSchema }),
    controller.optimizeRl
  );
  router.post(
    '/evaluation/controller',
    authorizedRoles,
    validate({ body: evaluateControllerSchema }),
    controller.evaluateController
  );
  router.post(
    '/evaluation/compare',
    authorizedRoles,
    validate({ body: compareControllersSchema }),
    controller.compareControllers
  );

  router.get('/jobs', validate({ query: listJobsQuerySchema }), controller.listJobs);
  router.get('/jobs/:id', validate({ params: jobIdParamSchema }), controller.getJob);
  router.post('/jobs/:id/cancel', validate({ params: jobIdParamSchema }), controller.cancelJob);

  return router;
}

export default createMlEngineRouter;
