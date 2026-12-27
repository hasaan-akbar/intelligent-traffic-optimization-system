import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as controller from './experiments.controller.js';
import {
  compareExperimentsQuerySchema,
  createExperimentSchema,
  experimentIdParamSchema,
  listExperimentsQuerySchema,
  updateExperimentSchema,
} from './experiments.schema.js';

export function createExperimentsRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', validate({ query: listExperimentsQuerySchema }), controller.list);
  router.post('/', validate({ body: createExperimentSchema }), controller.create);
  router.get('/compare', validate({ query: compareExperimentsQuerySchema }), controller.compare);

  router.get('/:id', validate({ params: experimentIdParamSchema }), controller.getById);
  router.patch(
    '/:id',
    validate({ params: experimentIdParamSchema, body: updateExperimentSchema }),
    controller.update
  );
  router.put(
    '/:id',
    validate({ params: experimentIdParamSchema, body: updateExperimentSchema }),
    controller.update
  );
  router.delete('/:id', validate({ params: experimentIdParamSchema }), controller.remove);
  router.get('/:id/jobs', validate({ params: experimentIdParamSchema }), controller.jobs);
  router.get('/:id/results', validate({ params: experimentIdParamSchema }), controller.results);
  router.get('/:id/metrics', validate({ params: experimentIdParamSchema }), controller.results);
  router.get('/:id/compare', validate({ params: experimentIdParamSchema }), controller.compareById);
  router.post('/:id/run', validate({ params: experimentIdParamSchema }), controller.run);

  return router;
}

export default createExperimentsRouter;
