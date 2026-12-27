import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as controller from './intersections.controller.js';
import {
  createIntersectionSchema,
  intersectionIdParamSchema,
  intersectionStatusSchema,
  listIntersectionsQuerySchema,
  updateIntersectionSchema,
} from './intersections.schema.js';

export function createIntersectionsRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', validate({ query: listIntersectionsQuerySchema }), controller.list);
  router.post('/', validate({ body: createIntersectionSchema }), controller.create);
  router.get('/:id', validate({ params: intersectionIdParamSchema }), controller.getById);
  router.patch(
    '/:id',
    validate({ params: intersectionIdParamSchema, body: updateIntersectionSchema }),
    controller.update
  );
  router.put(
    '/:id',
    validate({ params: intersectionIdParamSchema, body: updateIntersectionSchema }),
    controller.update
  );
  router.patch(
    '/:id/status',
    validate({ params: intersectionIdParamSchema, body: intersectionStatusSchema }),
    controller.updateStatus
  );
  router.delete('/:id', validate({ params: intersectionIdParamSchema }), controller.remove);
  router.get(
    '/:id/experiments',
    validate({ params: intersectionIdParamSchema }),
    controller.listExperiments
  );
  router.get(
    '/:id/metrics',
    validate({ params: intersectionIdParamSchema }),
    controller.listMetrics
  );

  return router;
}

export default createIntersectionsRouter;
