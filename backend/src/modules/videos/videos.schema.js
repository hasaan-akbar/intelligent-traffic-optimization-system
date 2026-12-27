import { z } from 'zod';

export const videoIdParamSchema = z.object({
  id: z.string().trim().min(1).max(32),
});

export const videoAnalysisParamSchema = z.object({
  id: z.string().trim().min(1).max(32),
  analysisId: z.coerce.number().int().positive(),
});

export const listVideosQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
  status: z.enum(['READY', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED']).optional(),
  is_sample: z.enum(['true', 'false', '1', '0']).optional(),
  sort_by: z.enum(['created_at', 'original_name', 'status']).optional(),
  sort_dir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional(),
});

export const analyzeVideoBodySchema = z
  .object({
    confidence: z.number().gt(0).lte(1).optional().default(0.25),
    img_size: z.number().int().min(160).max(1920).optional().default(640),
    frame_skip: z.number().int().min(1).max(60).optional().default(2),
    max_frames: z.number().int().min(1).max(10000).optional(),
    device: z.enum(['auto', 'cpu', 'cuda']).optional().default('auto'),
    disable_tracking: z.boolean().optional().default(false),
    low_max: z.number().int().min(1).optional().default(5),
    medium_max: z.number().int().min(2).optional().default(15),
    line: z.string().regex(/^\d+,\d+,\d+,\d+$/).optional(),
  })
  .refine((d) => d.medium_max > d.low_max, {
    path: ['medium_max'],
    message: 'medium_max must be greater than low_max.',
  });
