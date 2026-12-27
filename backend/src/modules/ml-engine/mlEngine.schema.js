import { z } from 'zod';

const ALL_SCENARIOS = ['low', 'medium', 'high', 'balanced', 'rush_hour'];
const EVAL_SCENARIOS = ['balanced', 'rush_hour'];

export const trafficAnalyzeSchema = z.object({
  video_path: z
    .string({ required_error: 'video_path is required.' })
    .min(1, 'video_path is required.')
    .refine((p) => p.toLowerCase().endsWith('.mp4'), 'Only .mp4 traffic videos are supported.'),
  video_id: z.coerce.number().int().positive().optional(),
  confidence: z.number().gt(0).lte(1).optional().default(0.25),
  img_size: z.number().int().min(160).max(1920).optional().default(640),
  frame_skip: z.number().int().min(1).max(60).optional().default(2),
  max_frames: z.number().int().min(1).max(10000).optional(),
  device: z.enum(['auto', 'cpu', 'cuda']).optional().default('auto'),
  disable_tracking: z.boolean().optional().default(false),
  low_max: z.number().int().min(1).optional().default(5),
  medium_max: z.number().int().min(2).optional().default(15),
  line: z
    .string()
    .regex(/^\d+,\d+,\d+,\d+$/, 'line must be formatted as "x1,y1,x2,y2"')
    .optional(),
}).refine((d) => d.medium_max > d.low_max, {
  path: ['medium_max'],
  message: 'medium_max must be greater than low_max.',
});

export const gaOptimizeSchema = z
  .object({
    scenario: z.enum(ALL_SCENARIOS, {
      errorMap: () => ({
        message: `scenario must be one of: ${ALL_SCENARIOS.join(', ')}.`,
      }),
    }),
    experiment_id: z.coerce.number().int().positive().optional(),
    population_size: z.number().int().min(4).max(500).optional().default(12),
    generations: z.number().int().min(1).max(1000).optional().default(10),
    end_time: z.number().min(60).max(86400).optional().default(1200),
    seeds: z.array(z.number().int()).min(1).max(20).optional().default([1, 2]),
    seed: z.number().int().optional().default(42),
    crossover_rate: z.number().min(0).max(1).optional().default(0.8),
    mutation_rate: z.number().min(0).max(1).optional().default(0.15),
    mutation_sigma: z.number().gt(0).max(30).optional().default(5.0),
    elitism: z.number().int().min(0).max(50).optional().default(2),
    tournament_k: z.number().int().min(2).max(20).optional().default(3),
    selection_strategy: z.string().optional(),
    fitness_function: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.selection_strategy && data.selection_strategy !== 'tournament') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['selection_strategy'],
        message:
          'Only "tournament" selection strategy is implemented in the Python GA ML Engine (C-05).',
      });
    }
    if (data.fitness_function && data.fitness_function !== 'weighted_wait_queue') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fitness_function'],
        message:
          'Only "weighted_wait_queue" fitness function F = -(1.0*W + 2.5*Q) is implemented in the Python GA ML Engine (C-05).',
      });
    }
  });

export const rlOptimizeSchema = z
  .object({
    scenario: z.enum(ALL_SCENARIOS, {
      errorMap: () => ({
        message: `scenario must be one of: ${ALL_SCENARIOS.join(', ')}.`,
      }),
    }),
    experiment_id: z.coerce.number().int().positive().optional(),
    algorithm: z.string().optional().default('tabular_q_learning'),
    episodes: z.number().int().min(1).max(10000).optional().default(20),
    seeds: z.array(z.number().int()).min(1).max(20).optional().default([1, 2, 3]),
    end_time: z.number().min(60).max(86400).optional().default(1200),
    seed: z.number().int().optional().default(42),
    alpha: z.number().gt(0).lte(1).optional().default(0.1),
    gamma: z.number().min(0).max(1).optional().default(0.95),
    epsilon: z.number().min(0).max(1).optional().default(1.0),
    epsilon_decay: z.number().gt(0).lte(1).optional().default(0.95),
    min_epsilon: z.number().min(0).max(1).optional().default(0.05),
    decision_interval: z.number().int().min(1).max(60).optional().default(5),
    resume_policy_path: z.string().min(1).optional(),
    evaluate_after: z.boolean().optional().default(false),
    eval_seeds: z.array(z.number().int()).min(1).max(20).optional(),
    eval_end: z.number().min(60).max(86400).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.algorithm !== 'tabular_q_learning') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['algorithm'],
        message:
          'Only "tabular_q_learning" is supported by the Python ML Engine; DQN is not implemented (C-04).',
      });
    }
    if (data.min_epsilon > data.epsilon) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['min_epsilon'],
        message: 'min_epsilon must be less than or equal to epsilon.',
      });
    }
  });

export const evaluateControllerSchema = z.object({
  controller: z.enum(['fixed_time', 'ga', 'rl']),
  scenario: z.enum(EVAL_SCENARIOS, {
    errorMap: () => ({
      message: `evaluate_controller.py only supports scenarios: ${EVAL_SCENARIOS.join(', ')} (C-02).`,
    }),
  }),
  experiment_id: z.coerce.number().int().positive().optional(),
  seeds: z.array(z.number().int()).min(1).max(20).optional().default([101]),
  end_time: z.number().min(60).max(86400).optional().default(600),
  green_ns: z.number().min(10).max(60).optional().default(42),
  green_ew: z.number().min(10).max(60).optional().default(42),
  ga_plan_path: z.string().min(1).optional(),
  rl_policy_path: z.string().min(1).optional(),
});

export const compareControllersSchema = z.object({
  scenarios: z
    .array(
      z.enum(EVAL_SCENARIOS, {
        errorMap: () => ({
          message: `compare_controllers.py only supports scenarios: ${EVAL_SCENARIOS.join(', ')} (C-02).`,
        }),
      })
    )
    .min(1)
    .optional()
    .default(['balanced', 'rush_hour']),
  controllers: z.array(z.enum(['fixed_time', 'ga', 'rl'])).min(1).optional().default(['fixed_time', 'ga', 'rl']),
  seeds: z.array(z.number().int()).min(1).max(20).optional().default([101]),
  end_time: z.number().min(60).max(86400).optional().default(600),
  ga_balanced_plan: z.string().min(1).optional(),
  ga_rush_hour_plan: z.string().min(1).optional(),
  rl_balanced_policy: z.string().min(1).optional(),
  rl_rush_hour_policy: z.string().min(1).optional(),
});

export const jobIdParamSchema = z.object({
  id: z.string().uuid('Job ID must be a valid UUID.'),
});

export const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']).optional(),
  job_type: z
    .enum(['video_analysis', 'simulation', 'rl_training', 'ga_optimization', 'benchmark'])
    .optional(),
});
