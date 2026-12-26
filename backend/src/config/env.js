import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),

  DB_HOST: z.string().min(1, 'DB_HOST is required').default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().min(1, 'DB_USER is required'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().min(1, 'DB_NAME is required').default('itsos_db'),
  DB_POOL_LIMIT: z.coerce.number().int().min(1).max(100).default(10),

  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().min(1).default('24h'),
  JWT_REMEMBER_EXPIRES_IN: z.string().min(1).default('7d'),

  PROJECT_ROOT: z.string().min(1).default('..'),
  PYTHON_EXECUTABLE: z.string().min(1).default('../.venv/Scripts/python.exe'),
  STORAGE_DIR: z.string().min(1).default('./storage'),
  MAX_CONCURRENT_JOBS: z.coerce.number().int().min(1).max(16).default(2),
  JOB_TIMEOUT_MS: z.coerce.number().int().min(1000).max(86400000).default(1800000),
});

export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return Object.freeze(result.data);
}

export const env = parseEnv(process.env);
export default env;
