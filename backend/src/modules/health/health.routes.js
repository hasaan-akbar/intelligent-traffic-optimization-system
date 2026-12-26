import { Router } from 'express';
import { createHealthController } from './health.controller.js';

export function createHealthRouter(deps = {}) {
  const router = Router();
  router.get('/', createHealthController(deps));
  return router;
}

export default createHealthRouter;
