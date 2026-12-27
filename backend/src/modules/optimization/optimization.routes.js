import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as controller from './optimization.controller.js';
import {
  compareOptimizationQuerySchema,
  listOptimizationQuerySchema,
  optimizationIdParamSchema,
} from './optimization.schema.js';

export function createOptimizationRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/ga', validate({ query: listOptimizationQuerySchema }), controller.listGa);
  router.get('/ga/:id', validate({ params: optimizationIdParamSchema }), controller.getGa);
  router.get('/rl', validate({ query: listOptimizationQuerySchema }), controller.listRl);
  router.get('/rl/:id', validate({ params: optimizationIdParamSchema }), controller.getRl);
  router.get('/compare', validate({ query: compareOptimizationQuerySchema }), controller.compare);

  return router;
}

export default createOptimizationRouter;
