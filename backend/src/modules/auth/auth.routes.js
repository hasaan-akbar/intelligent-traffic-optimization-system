import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { authRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as authController from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.schema.js';

export function createAuthRouter({ enableRateLimit = true } = {}) {
  const router = Router();
  const limiters = enableRateLimit ? [authRateLimiter] : [];

  router.post('/register', ...limiters, validate({ body: registerSchema }), authController.register);
  router.post('/login', ...limiters, validate({ body: loginSchema }), authController.login);
  router.post('/logout', requireAuth, authController.logout);
  router.get('/me', requireAuth, authController.me);

  return router;
}

export default createAuthRouter;
