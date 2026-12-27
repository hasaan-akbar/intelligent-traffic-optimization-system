import { z } from 'zod';

const ALL_SCENARIOS = ['low', 'medium', 'high', 'balanced', 'rush_hour'];

export const optimizationIdParamSchema = z.object({
  id: z.string().trim().min(1).max(32),
});

export const listOptimizationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  scenario: z.enum(ALL_SCENARIOS).optional(),
  status: z.string().max(32).optional(),
  search: z.string().max(120).optional(),
});

export const compareOptimizationQuerySchema = z.object({
  source: z.enum(['experiments', 'phase5']).optional().default('experiments'),
  ids: z.string().trim().optional(),
  intersection_id: z.coerce.number().int().positive().optional(),
  scenario: z.enum(ALL_SCENARIOS).optional(),
});
