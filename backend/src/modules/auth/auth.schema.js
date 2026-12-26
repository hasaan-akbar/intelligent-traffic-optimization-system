import { z } from 'zod';

export const passwordComplexitySchema = z
  .string({ required_error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must not exceed 128 characters.')
  .refine(
    (val) => /\d/.test(val) || /[^A-Za-z0-9]/.test(val),
    'Password must include at least one number or symbol.'
  );

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Full name is required.' })
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must not exceed 120 characters.'),
  email: z
    .string({ required_error: 'Email address is required.' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(255, 'Email address must not exceed 255 characters.'),
  password: passwordComplexitySchema,
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email address is required.' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Password is required.'),
  remember: z.boolean().optional().default(false),
});
