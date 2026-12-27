import { z } from 'zod';

const sumoPathSchema = z
  .string({ required_error: 'network_config_path is required.' })
  .trim()
  .min(1, 'network_config_path is required.')
  .max(512)
  .refine(
    (p) => /\.(sumocfg|net\.xml)$/i.test(p),
    'network_config_path must reference a .sumocfg or .net.xml file.'
  );

export const createIntersectionSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_-]{3,32}$/i, 'code must be 3-32 alphanumeric characters, dashes, or underscores.')
    .optional(),
  name: z
    .string({ required_error: 'Intersection name is required.' })
    .trim()
    .min(3, 'Intersection name must be at least 3 characters.')
    .max(150),
  description: z.string().trim().max(2000).optional().nullable(),
  network_config_path: sumoPathSchema,
  tls_id: z.string().trim().min(1).max(64).optional().default('C'),
  approaches_count: z.literal(4).optional().default(4),
  controller_type: z.enum(['fixed_time', 'ga', 'rl']).nullable().optional().default('fixed_time'),
  status: z.enum(['Active', 'Congested', 'Inactive']).optional().default('Active'),
  density: z.enum(['Low', 'Moderate', 'High']).optional().default('Moderate'),
  speed_limit: z.string().trim().max(64).optional().default('13.89 m/s (50 km/h)'),
  phase_config: z.record(z.unknown()).optional(),
  approaches_config: z.array(z.record(z.unknown())).length(4).optional(),
});

export const updateIntersectionSchema = createIntersectionSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const intersectionStatusSchema = z.object({
  status: z.enum(['Active', 'Congested', 'Inactive']),
});

export const intersectionIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Intersection ID or code is required.').max(32),
});

export const listIntersectionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
  status: z.enum(['Active', 'Congested', 'Inactive']).optional(),
  density: z.enum(['Low', 'Moderate', 'High']).optional(),
  sort_by: z.enum(['code', 'name', 'status', 'updated_at', 'created_at']).optional(),
  sort_dir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional(),
});
