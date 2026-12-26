import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

// Ensure test env defaults exist before importing app/config modules
process.env.NODE_ENV = 'test';
process.env.DB_USER = process.env.DB_USER || 'test_user';
process.env.DB_NAME = process.env.DB_NAME || 'itsos_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_key_must_be_at_least_32_characters_long';

const { createApp } = await import('../src/app.js');
const { parseEnv } = await import('../src/config/env.js');
const { PATHS, ensureStorageDirectories } = await import('../src/config/paths.js');
const { assertReadableArtifact, assertWritablePath } = await import('../src/utils/fileGuard.js');
const { validate } = await import('../src/middleware/validate.middleware.js');
const { errorHandler } = await import('../src/middleware/error.middleware.js');
const { parsePagination } = await import('../src/utils/pagination.js');

describe('Stage 7.3 — Environment Validation (Zod)', () => {
  it('accepts valid environment configuration', () => {
    const parsed = parseEnv({
      NODE_ENV: 'test',
      PORT: '8000',
      DB_HOST: '127.0.0.1',
      DB_PORT: '3306',
      DB_USER: 'itsos_user',
      DB_PASSWORD: '',
      DB_NAME: 'itsos_db',
      JWT_SECRET: 'a_very_secure_jwt_secret_with_more_than_32_chars',
    });
    expect(parsed.PORT).toBe(8000);
    expect(parsed.DB_NAME).toBe('itsos_db');
    expect(parsed.MAX_CONCURRENT_JOBS).toBe(2);
  });

  it('fails fast when JWT_SECRET is shorter than 32 characters', () => {
    expect(() =>
      parseEnv({
        DB_USER: 'itsos_user',
        JWT_SECRET: 'too_short',
      })
    ).toThrow(/JWT_SECRET/);
  });

  it('fails fast when DB_USER is missing', () => {
    expect(() =>
      parseEnv({
        JWT_SECRET: 'a_very_secure_jwt_secret_with_more_than_32_chars',
      })
    ).toThrow(/DB_USER/);
  });
});

describe('Stage 7.3 — Health Endpoint & Error Envelope', () => {
  it('returns 200 OK when DB, Python runtime, and storage directories are healthy', async () => {
    await ensureStorageDirectories();
    const app = createApp({
      healthDeps: {
        dbChecker: async () => ({ connected: true, error: null }),
      },
    });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.dependencies.database).toBe('connected');
    expect(res.body.data.dependencies.python_ml_runtime).toBe('available');
    expect(res.body.data.dependencies.storage.ready).toBe(true);
  });

  it('returns 503 SERVICE_UNAVAILABLE when database is disconnected (never false healthy)', async () => {
    await ensureStorageDirectories();
    const app = createApp({
      healthDeps: {
        dbChecker: async () => ({ connected: false, error: 'ECONNREFUSED' }),
      },
    });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error_code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body.data.dependencies.database).toBe('disconnected');
  });

  it('returns structured 404 JSON envelope for unknown routes', async () => {
    const app = createApp({
      healthDeps: { dbChecker: async () => ({ connected: true, error: null }) },
    });

    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      detail: 'Route GET /api/does-not-exist does not exist',
      error_code: 'ROUTE_NOT_FOUND',
      status: 404,
    });
  });

  it('returns structured 400 VALIDATION_ERROR on Zod middleware failure', async () => {
    const testApp = express();
    testApp.use(express.json());
    const testSchema = z.object({ name: z.string().min(3) });
    testApp.post('/api/_test-validate', validate({ body: testSchema }), (req, res) =>
      res.json({ ok: true, body: req.body })
    );
    testApp.use(errorHandler);

    const res = await request(testApp).post('/api/_test-validate').send({ name: 'a' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
    expect(res.body.errors).toHaveProperty('name');
  });
});

describe('Stage 7.3 — FileGuard Security & Artifact Protection', () => {
  it('allows writes strictly inside backend/storage/', () => {
    const validTarget = path.join(PATHS.jobsDir, 'job-123', 'eval.json');
    expect(assertWritablePath(validTarget)).toBe(path.resolve(validTarget));
  });

  it('blocks writes to frontend/, ml-engine/, simulation/, and datasets/', () => {
    const protectedTargets = [
      path.join(PATHS.projectRoot, 'frontend', 'src', 'App.jsx'),
      path.join(PATHS.projectRoot, 'ml-engine', 'artifacts', 'rl_policies', 'rl_balanced.json'),
      path.join(PATHS.projectRoot, 'simulation', 'configs', 'medium_traffic.sumocfg'),
      path.join(PATHS.projectRoot, 'datasets', 'processed', 'phase5', 'phase5_summary.csv'),
    ];
    for (const target of protectedTargets) {
      expect(() => assertWritablePath(target)).toThrow(/prohibited/i);
    }
  });

  it('blocks path traversal attempts escaping backend/storage/', () => {
    const traversal = path.join(PATHS.storageRoot, '..', '..', 'ml-engine', 'README.md');
    expect(() => assertWritablePath(traversal)).toThrow();
  });

  it('allows read-only access to approved ML artifacts and blocks arbitrary system paths', () => {
    const validArtifact = 'ml-engine/artifacts/ga_best_plans/ga_rush_hour_val.json';
    expect(assertReadableArtifact(validArtifact)).toContain('ga_rush_hour_val.json');

    expect(() => assertReadableArtifact('../../../Windows/System32/drivers/etc/hosts')).toThrow(
      /outside approved artifact directories/i
    );
  });
});

describe('Stage 7.3 — Pagination Helper', () => {
  it('enforces safe defaults and sort field allowlisting', () => {
    const parsed = parsePagination(
      { page: '2', limit: '500', sort_by: 'DROP TABLE users', sort_dir: 'ASC', search: '  ga ' },
      { allowedSortFields: ['created_at', 'name'], defaultSortBy: 'created_at' }
    );
    expect(parsed).toEqual({
      page: 2,
      limit: 100,
      offset: 100,
      sortBy: 'created_at',
      sortDir: 'asc',
      search: 'ga',
    });
  });
});
