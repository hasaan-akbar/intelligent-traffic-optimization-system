import { z } from 'zod';
import { passwordComplexitySchema } from '../auth/auth.schema.js';

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must not exceed 120 characters.')
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email address.')
      .max(255, 'Email address must not exceed 255 characters.')
      .optional(),
  })
  .strict('Only profile fields (name, email) may be updated through this endpoint.')
  .refine((data) => data.name !== undefined || data.email !== undefined, {
    message: 'Provide at least one profile field (name or email) to update.',
  });

export const changePasswordSchema = z
  .object({
    current_password: z
      .string({ required_error: 'Current password is required.' })
      .min(1, 'Current password is required.'),
    new_password: passwordComplexitySchema,
  })
  .refine((data) => data.current_password !== data.new_password, {
    path: ['new_password'],
    message: 'New password must be different from your current password.',
  });

export const userIdParamSchema = z.object({
  id: z.coerce.number().int().positive('User ID must be a positive integer.'),
});

export const updateUserStatusSchema = z.object({
  is_active: z.boolean({ required_error: 'is_active boolean is required.' }),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
  role: z.enum(['registered_user', 'researcher', 'admin']).optional(),
  is_active: z
    .enum(['true', 'false', '1', '0'])
    .optional(),
  sort_by: z.enum(['created_at', 'name', 'email', 'role']).optional(),
  sort_dir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional(),
});
