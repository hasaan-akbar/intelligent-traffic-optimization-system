import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as controller from './reports.controller.js';
import {
  createReportSchema,
  listReportsQuerySchema,
  reportIdParamSchema,
} from './reports.schema.js';

export function createReportsRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', validate({ query: listReportsQuerySchema }), controller.list);
  router.post('/', validate({ body: createReportSchema }), controller.create);
  router.get('/:id', validate({ params: reportIdParamSchema }), controller.getById);
  router.get('/:id/download', validate({ params: reportIdParamSchema }), controller.download);
  router.delete('/:id', validate({ params: reportIdParamSchema }), controller.remove);

  return router;
}

export default createReportsRouter;
