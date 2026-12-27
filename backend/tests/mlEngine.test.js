import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const { createApp } = await import('../src/app.js');
const { closePool, getPool } = await import('../src/config/database.js');
const { PATHS, ensureStorageDirectories } = await import('../src/config/paths.js');
const { signAccessToken } = await import('../src/modules/auth/auth.service.js');
const { createPythonHealthService } = await import(
  '../src/modules/ml-engine/pythonHealth.service.js'
);
const { PythonProcessManager } = await import(
  '../src/modules/ml-engine/pythonProcessManager.js'
);
const { createMlEngineService } = await import(
  '../src/modules/ml-engine/mlEngine.service.js'
);

function createFakeChild({ exitCode = 0, stdout = '', stderr = '', delayMs = 20, onSpawn } = {}) {
  const child = new EventEmitter();
  child.pid = 99999;
  child.killed = false;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = () => {
    child.killed = true;
    setTimeout(() => child.emit('close', null, 'SIGTERM'), 5);
  };

  setTimeout(async () => {
    if (child.killed) return;
    if (onSpawn) await onSpawn();
    if (stdout) child.stdout.emit('data', Buffer.from(stdout));
    if (stderr) child.stderr.emit('data', Buffer.from(stderr));
    if (!child.killed) {
      child.emit('close', exitCode, null);
    }
  }, delayMs);

  return child;
}

async function pollJobUntilTerminal(app, token, jobId, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await request(app)
      .get(`/api/ml/jobs/${jobId}`)
      .set('Authorization', `Bearer ${token}`);
    if (res.status !== 200) return res;
    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(res.body.data.status)) {
      return res;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for job ${jobId}`);
}

const runTag = `ml_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const adminEmail = `${runTag}_admin@itsos-test.edu`;
const userEmail = `${runTag}_user@itsos-test.edu`;
const otherEmail = `${runTag}_other@itsos-test.edu`;
const createdJobIds = [];

describe('Stage 7.5 — Python Runtime Health & Process Manager', () => {
  it('verifies REAL Python ML Engine runtime readiness (.venv + traffic_ml + deps)', async () => {
    const realHealthCheck = createPythonHealthService();
    const status = await realHealthCheck({ force: true });

    expect(status.executable_found).toBe(true);
    expect(status.python_version).toMatch(/^3\.13\./);
    expect(status.traffic_ml_importable).toBe(true);
    expect(status.dependencies.cv2).toBe(true);
    expect(status.dependencies.ultralytics).toBe(true);
    expect(status.dependencies.numpy).toBe(true);
    expect(status.dependencies.traci).toBe(true);
    expect(status.artifacts.yolo_weights).toBe(true);
    expect(status.artifacts.ga_plans).toBe(true);
    expect(status.artifacts.rl_policies).toBe(true);
    expect(status.ready).toBe(true);
  });

  it('reports ready=false when Python executable is missing (never false healthy)', async () => {
    const missingPm = new PythonProcessManager({
      pythonExecutable: path.join(PATHS.projectRoot, 'nonexistent_python.exe'),
    });
    const healthCheck = createPythonHealthService({ processManager: missingPm });
    const status = await healthCheck({ force: true });

    expect(status.ready).toBe(false);
    expect(status.executable_found).toBe(false);
  });

  it('reports ready=false when probe returns invalid JSON or missing dependencies', async () => {
    const badJsonPm = new PythonProcessManager({
      spawnFn: () => createFakeChild({ exitCode: 0, stdout: 'NOT JSON\n' }),
    });
    badJsonPm.verifyExecutable = async () => true;
    const badHealth = await createPythonHealthService({ processManager: badJsonPm })({ force: true });
    expect(badHealth.ready).toBe(false);

    const missingDepPm = new PythonProcessManager({
      spawnFn: () =>
        createFakeChild({
          exitCode: 0,
          stdout: JSON.stringify({
            python_version: '3.13.0',
            dependencies: { traffic_ml: false, cv2: false },
            sumo_available: false,
          }),
        }),
    });
    missingDepPm.verifyExecutable = async () => true;
    const depHealth = await createPythonHealthService({ processManager: missingDepPm })({
      force: true,
    });
    expect(depHealth.ready).toBe(false);
    expect(depHealth.traffic_ml_importable).toBe(false);
  });

  it('blocks unapproved arbitrary Python script execution and non-string args', () => {
    const pm = new PythonProcessManager();
    expect(() => pm.runScript({ scriptKey: 'arbitrary_shell_script', args: [] })).toThrow(
      /Unapproved Python entry point/i
    );
    expect(() => pm.runScript({ scriptKey: 'optimizeGa', args: [123] })).toThrow(
      /array of strings/i
    );
  });

  it('handles process crashes, timeouts, concurrency limits, and safe cancellation', async () => {
    // 1. Crash (exit code 2)
    const crashPm = new PythonProcessManager({
      spawnFn: () => createFakeChild({ exitCode: 2, stderr: 'Error: bad arg\n' }),
    });
    const crashRes = await crashPm.runScript({ scriptKey: 'optimizeGa', args: ['--scenario', 'high'] });
    expect(crashRes.ok).toBe(false);
    expect(crashRes.exitCode).toBe(2);
    expect(crashRes.stderr).toContain('bad arg');

    // 2. Timeout
    const timeoutPm = new PythonProcessManager({
      spawnFn: () => createFakeChild({ exitCode: 0, delayMs: 500 }),
    });
    const timeoutRes = await timeoutPm.runScript({
      scriptKey: 'optimizeGa',
      args: [],
      timeoutMs: 40,
    });
    expect(timeoutRes.ok).toBe(false);
    expect(timeoutRes.timedOut).toBe(true);

    // 3. Concurrency limit = 1 serializes executions
    let concurrentNow = 0;
    let maxObserved = 0;
    const seqPm = new PythonProcessManager({
      maxConcurrent: 1,
      spawnFn: () => {
        concurrentNow += 1;
        maxObserved = Math.max(maxObserved, concurrentNow);
        return createFakeChild({
          exitCode: 0,
          delayMs: 35,
          onSpawn: () => {
            concurrentNow -= 1;
          },
        });
      },
    });
    const [r1, r2] = await Promise.all([
      seqPm.runScript({ executionId: 'c1', scriptKey: 'optimizeGa', args: [] }),
      seqPm.runScript({ executionId: 'c2', scriptKey: 'optimizeGa', args: [] }),
    ]);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(maxObserved).toBe(1);
  });
});

describe('Stage 7.5 — /api/ml Endpoints, Jobs, Security & Real SUMO Integration', () => {
  let adminToken;
  let userToken;
  let otherToken;

  beforeAll(async () => {
    await ensureStorageDirectories();
    const hash = await bcrypt.hash('TestPass123!', 10);
    const pool = getPool();

    const [aRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)",
      ['ML Admin', adminEmail, hash]
    );
    adminToken = signAccessToken({ id: aRes.insertId, email: adminEmail, role: 'admin' }).token;

    const [uRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'researcher', 1)",
      ['ML Researcher', userEmail, hash]
    );
    userToken = signAccessToken({ id: uRes.insertId, email: userEmail, role: 'researcher' }).token;

    const [oRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'registered_user', 1)",
      ['Other User', otherEmail, hash]
    );
    otherToken = signAccessToken({ id: oRes.insertId, email: otherEmail, role: 'registered_user' }).token;
  });

  afterAll(async () => {
    const pool = getPool();
    if (createdJobIds.length > 0) {
      const gaCodes = createdJobIds.map((id) => `GA-${String(id).replace(/-/g, '').slice(0, 8).toUpperCase()}`);
      const rlCodes = createdJobIds.map((id) => `POL-${String(id).replace(/-/g, '').slice(0, 8).toUpperCase()}`);
      await pool.query('DELETE FROM ga_runs WHERE is_pretrained_artifact = 0 AND code IN (?)', [gaCodes]).catch(() => {});
      await pool.query('DELETE FROM rl_models WHERE is_pretrained_artifact = 0 AND code IN (?)', [rlCodes]).catch(() => {});
      await pool.query('DELETE FROM background_jobs WHERE id IN (?)', [createdJobIds]);
      for (const id of createdJobIds) {
        await fs.rm(path.join(PATHS.jobsDir, id), { recursive: true, force: true }).catch(() => {});
      }
    }
    await pool.query('DELETE FROM users WHERE email IN (?)', [
      [adminEmail, userEmail, otherEmail],
    ]);
    await closePool();
  });

  it('enforces authentication, JWT validation, capabilities, and real /api/ml/health', async () => {
    const app = createApp({ enableRateLimit: false });

    const unauth = await request(app).get('/api/ml/capabilities');
    expect(unauth.status).toBe(401);

    const badJwt = await request(app)
      .get('/api/ml/health')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badJwt.status).toBe(401);

    const capRes = await request(app)
      .get('/api/ml/capabilities')
      .set('Authorization', `Bearer ${userToken}`);
    expect(capRes.status).toBe(200);
    expect(capRes.body.data.operations.length).toBe(5);

    const healthRes = await request(app)
      .get('/api/ml/health')
      .set('Authorization', `Bearer ${userToken}`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.ready).toBe(true);
    expect(healthRes.body.data.traffic_ml_importable).toBe(true);
  });

  it('rejects unsupported RL algorithm (dqn), unsupported GA options, unsupported eval scenario, and path traversal', async () => {
    const app = createApp({ enableRateLimit: false });

    // C-04: Reject DQN
    const dqnRes = await request(app)
      .post('/api/ml/optimization/rl')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ scenario: 'rush_hour', algorithm: 'dqn', episodes: 5 });
    expect(dqnRes.status).toBe(400);
    expect(dqnRes.body.error_code).toBe('VALIDATION_ERROR');

    // C-05: Reject unsupported GA selection strategy
    const gaBadRes = await request(app)
      .post('/api/ml/optimization/ga')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ scenario: 'rush_hour', selection_strategy: 'roulette' });
    expect(gaBadRes.status).toBe(400);
    expect(gaBadRes.body.error_code).toBe('VALIDATION_ERROR');

    // C-02: Reject unsupported scenario on evaluate_controller.py
    const evalBadRes = await request(app)
      .post('/api/ml/evaluation/controller')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ controller: 'fixed_time', scenario: 'medium' });
    expect(evalBadRes.status).toBe(400);
    expect(evalBadRes.body.error_code).toBe('VALIDATION_ERROR');

    // Path traversal attack on video_path
    const traversalRes = await request(app)
      .post('/api/ml/traffic/analyze')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ video_path: '../../../Windows/System32/evil.mp4' });
    expect(traversalRes.status).toBe(403);
    expect(traversalRes.body.error_code).toBe('ARTIFACT_PATH_FORBIDDEN');
  });

  it('executes mocked Traffic Analysis, GA, and RL jobs through MySQL background_jobs with ownership RBAC', async () => {
    const mockPm = new PythonProcessManager({
      spawnFn: (_exe, args) => {
        const script = path.basename(args[0]);
        return createFakeChild({
          exitCode: 0,
          delayMs: 25,
          onSpawn: async () => {
            if (script === 'analyze_video.py') {
              const summaryIdx = args.indexOf('--summary-out');
              await fs.writeFile(
                args[summaryIdx + 1],
                JSON.stringify({
                  counts: { frames_processed: 10, avg_vehicles_per_frame: 5.5 },
                  density: { level: 'MEDIUM', vehicle_count: 5.5 },
                  outputs: { annotated_video: 'annotated.mp4', summary_json: args[summaryIdx + 1] },
                })
              );
            } else if (script === 'optimize_ga.py') {
              const outIdx = args.indexOf('--out');
              const histIdx = args.indexOf('--history-out');
              await fs.writeFile(
                args[outIdx + 1],
                JSON.stringify({ scenario: 'rush_hour', g_ns: 24, g_ew: 12, fitness: -18.5 })
              );
              await fs.writeFile(
                args[histIdx + 1],
                JSON.stringify({
                  scenario: 'rush_hour',
                  best_plan: { g_ns: 24, g_ew: 12, fitness: -18.5 },
                  history: [{ generation: 1, best_fitness: -18.5, mean_fitness: -22.0 }],
                })
              );
            } else if (script === 'train_rl.py') {
              const polIdx = args.indexOf('--policy-out');
              const histIdx = args.indexOf('--history-out');
              await fs.writeFile(
                args[polIdx + 1],
                JSON.stringify({ algorithm: 'tabular_q_learning', q_table: { '0,0,0,0': [0, 0] } })
              );
              await fs.writeFile(
                args[histIdx + 1],
                JSON.stringify({
                  scenario: 'rush_hour',
                  episodes: 2,
                  best_episode: 2,
                  best_reward: -120.5,
                  history: [{ episode: 1, total_reward: -150.0 }],
                })
              );
            }
          },
        });
      },
    });

    const mockedService = createMlEngineService({ processManager: mockPm });
    const app = createApp({ mlEngineDeps: { service: mockedService }, enableRateLimit: false });

    // 1. Traffic Analysis
    const vidRes = await request(app)
      .post('/api/ml/traffic/analyze')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        video_path:
          'datasets/raw/aicity2021/track1_vehicle_counting/extracted/AIC21_Track1_Vehicle_Counting/counting_gt_sample/counting_example_cam_5_1min.mp4',
        max_frames: 10,
      });
    expect(vidRes.status).toBe(202);
    createdJobIds.push(vidRes.body.data.job_id);
    const vidFinal = await pollJobUntilTerminal(app, userToken, vidRes.body.data.job_id);
    expect(vidFinal.body.data.status).toBe('COMPLETED');
    expect(vidFinal.body.data.result.density.level).toBe('MEDIUM');

    // Ownership check: other user cannot view user's job, admin CAN
    const forbiddenJob = await request(app)
      .get(`/api/ml/jobs/${vidRes.body.data.job_id}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbiddenJob.status).toBe(403);

    const adminJob = await request(app)
      .get(`/api/ml/jobs/${vidRes.body.data.job_id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminJob.status).toBe(200);

    // 2. GA Optimization
    const gaRes = await request(app)
      .post('/api/ml/optimization/ga')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ scenario: 'rush_hour', population_size: 6, generations: 2, end_time: 120 });
    expect(gaRes.status).toBe(202);
    createdJobIds.push(gaRes.body.data.job_id);
    const gaFinal = await pollJobUntilTerminal(app, userToken, gaRes.body.data.job_id);
    expect(gaFinal.body.data.status).toBe('COMPLETED');
    expect(gaFinal.body.data.result.best_plan.g_ns).toBe(24);

    // 3. RL Optimization
    const rlRes = await request(app)
      .post('/api/ml/optimization/rl')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ scenario: 'rush_hour', episodes: 2, end_time: 120 });
    expect(rlRes.status).toBe(202);
    createdJobIds.push(rlRes.body.data.job_id);
    const rlFinal = await pollJobUntilTerminal(app, userToken, rlRes.body.data.job_id);
    expect(rlFinal.body.data.status).toBe('COMPLETED');
    expect(rlFinal.body.data.result.best_reward).toBe(-120.5);
  });

  it('marks job FAILED when Python exits 0 without producing required JSON artifact', async () => {
    const emptyPm = new PythonProcessManager({
      spawnFn: () => createFakeChild({ exitCode: 0, delayMs: 15 }),
    });
    const service = createMlEngineService({ processManager: emptyPm });
    const app = createApp({ mlEngineDeps: { service }, enableRateLimit: false });

    const res = await request(app)
      .post('/api/ml/optimization/ga')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ scenario: 'balanced', population_size: 4, generations: 1, end_time: 60 });
    expect(res.status).toBe(202);
    createdJobIds.push(res.body.data.job_id);

    const finalRes = await pollJobUntilTerminal(app, userToken, res.body.data.job_id);
    expect(finalRes.body.data.status).toBe('FAILED');
    expect(finalRes.body.data.error_message).toMatch(/not generated/i);
  });

  it(
    'executes REAL end-to-end Python + SUMO evaluate_controller.py (60s balanced fixed_time) into isolated job dir',
    async () => {
      const app = createApp({ enableRateLimit: false });

      const res = await request(app)
        .post('/api/ml/evaluation/controller')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          controller: 'fixed_time',
          scenario: 'balanced',
          seeds: [101],
          end_time: 60,
          green_ns: 30,
          green_ew: 30,
        });

      expect(res.status).toBe(202);
      const jobId = res.body.data.job_id;
      createdJobIds.push(jobId);

      const finalRes = await pollJobUntilTerminal(app, userToken, jobId, 60000);
      expect(finalRes.status).toBe(200);
      expect(finalRes.body.data.status).toBe('COMPLETED');
      expect(finalRes.body.data.exit_code).toBe(0);
      expect(finalRes.body.data.result.controller).toBe('fixed_time');
      expect(finalRes.body.data.result.episodes.length).toBe(1);
      expect(finalRes.body.data.result.episodes[0].seed).toBe(101);
    },
    65000
  );
});
