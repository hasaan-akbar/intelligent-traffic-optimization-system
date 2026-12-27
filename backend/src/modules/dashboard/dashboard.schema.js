import { z } from 'zod';

export const dashboardRangeSchema = z.object({
  range: z.enum(['1h', '24h', '7d', '30d', 'all']).optional().default('all'),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});
