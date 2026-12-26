import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as usersController from './users.controller.js';
import {
  changePasswordSchema,
  listUsersQuerySchema,
  updateProfileSchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from './users.schema.js';

export function createUsersRouter() {
  const router = Router();

  // All user management routes require authentication
  router.use(requireAuth);

  // Self-service profile routes (must be registered BEFORE /:id)
  router.get('/profile', usersController.getProfile);
  router.patch('/profile', validate({ body: updateProfileSchema }), usersController.updateProfile);
  router.patch(
    '/change-password',
    validate({ body: changePasswordSchema }),
    usersController.changePassword
  );

  // Admin & authorized user management routes
  router.get(
    '/',
    requireRole('admin'),
    validate({ query: listUsersQuerySchema }),
    usersController.listUsers
  );
  router.get(
    '/:id',
    validate({ params: userIdParamSchema }),
    usersController.getUserById
  );
  router.patch(
    '/:id/status',
    requireRole('admin'),
    validate({ params: userIdParamSchema, body: updateUserStatusSchema }),
    usersController.updateUserStatus
  );

  return router;
}

export default createUsersRouter;
