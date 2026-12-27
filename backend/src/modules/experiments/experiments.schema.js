import { z } from 'zod';

const ALL_SCENARIOS = ['low', 'medium', 'high', 'balanced', 'rush_hour'];

export const createExperimentSchema = z.object({
  name: z.string({ required_error: 'Experiment name is required.' }).trim().min(2).max(180),
  description: z.string().trim().max(2000).optional().nullable(),
  intersection_id: z.coerce.number().int().positive('intersection_id must be a positive integer.'),
  controller_type: z.enum(['fixed_time', 'rl', 'ga']),
  scenario: z.enum(ALL_SCENARIOS),
  sumo_cfg: z.string().trim().min(1).max(512).optional(),
  seed: z.coerce.number().int().optional().default(42),
  seeds: z.array(z.number().int()).min(1).max(20).optional(),
  simulation_duration: z.coerce.number().int().min(60).max(86400).optional().default(3600),
  controller_params: z.record(z.unknown()).optional().default({}),
});

export const updateExperimentSchema = createExperimentSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const experimentIdParamSchema = z.object({
  id: z.string().trim().min(1).max(32),
});

export const listExperimentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
  controller_type: z.enum(['fixed_time', 'rl', 'ga']).optional(),
  scenario: z.enum(ALL_SCENARIOS).optional(),
  status: z.enum(['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']).optional(),
  intersection_id: z.coerce.number().int().positive().optional(),
  sort_by: z.enum(['created_at', 'code', 'name', 'status']).optional(),
  sort_dir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional(),
});

export const compareExperimentsQuerySchema = z.object({
  ids: z.string().trim().optional(),
  intersection_id: z.coerce.number().int().positive().optional(),
  scenario: z.enum(ALL_SCENARIOS).optional(),
});
