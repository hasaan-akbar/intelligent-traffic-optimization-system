import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { videoUploadMiddleware } from '../../middleware/upload.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as controller from './videos.controller.js';
import {
  analyzeVideoBodySchema,
  listVideosQuerySchema,
  videoAnalysisParamSchema,
  videoIdParamSchema,
} from './videos.schema.js';

export function createVideosRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', validate({ query: listVideosQuerySchema }), controller.list);
  router.post('/', videoUploadMiddleware, controller.upload);
  router.get('/:id', validate({ params: videoIdParamSchema }), controller.getById);
  router.delete('/:id', validate({ params: videoIdParamSchema }), controller.remove);
  router.post(
    '/:id/analyze',
    validate({ params: videoIdParamSchema, body: analyzeVideoBodySchema }),
    controller.analyze
  );
  router.get('/:id/analyses', validate({ params: videoIdParamSchema }), controller.listAnalyses);
  router.get(
    '/:id/analyses/:analysisId',
    validate({ params: videoAnalysisParamSchema }),
    controller.getAnalysis
  );

  return router;
}

export default createVideosRouter;
