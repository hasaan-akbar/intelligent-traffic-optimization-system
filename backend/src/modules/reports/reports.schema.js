import { z } from 'zod';

export const reportIdParamSchema = z.object({
  id: z.string().trim().min(1).max(32),
});

export const createReportSchema = z.object({
  name: z
    .string({ required_error: 'Report name is required.' })
    .trim()
    .min(3, 'Report name must be at least 3 characters.')
    .max(180),
  report_type: z.enum([
    'simulation',
    'video_analysis',
    'ga_optimization',
    'rl_training',
    'controller_comparison',
  ]),
  format: z.enum(['PDF', 'CSV']),
  experiment_id: z.coerce.number().int().positive().optional().nullable(),
  video_id: z.coerce.number().int().positive().optional().nullable(),
  compare_experiment_ids: z.array(z.coerce.number().int().positive()).min(2).max(20).optional(),
});

export const listReportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
  report_type: z
    .enum(['simulation', 'video_analysis', 'ga_optimization', 'rl_training', 'controller_comparison'])
    .optional(),
  format: z.enum(['PDF', 'CSV']).optional(),
  status: z.enum(['Generating', 'Completed', 'Failed']).optional(),
});
