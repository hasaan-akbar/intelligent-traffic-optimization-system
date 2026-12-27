import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { getPool } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { PATHS } from '../src/config/paths.js';
import {
  syncJobCompleted,
  syncJobRunning,
  syncJobTerminalError,
} from '../src/modules/ml-engine/domainSync.service.js';
import { createJob, findJobById, recoverStaleJobs } from '../src/modules/ml-engine/jobs.repository.js';

const app = createApp({ enableRateLimit: false });
const RUN_TAG = `s77_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

const createdUserIds = [];
const createdIntersectionIds = [];
const createdExperimentIds = [];
const createdVideoIds = [];
const createdJobIds = [];
const createdReportIds = [];
const createdGaCodes = [];
const createdRlCodes = [];
const createdDirsToClean = [];

let adminToken;
let userAToken;
let userAId;
let userBToken;
let userBId;
let userAEmail;
let int001Id;

async function pollJobUntilDone(token, jobId, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await request(app)
      .get(`/api/ml/jobs/${jobId}`)
      .set('Authorization', `Bearer ${token}`);
    const status = res.body?.data?.status;
    if (status === 'COMPLETED' || status === 'FAILED' || status === 'CANCELLED') {
      return res.body.data;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for job ${jobId}`);
}

describe('Stage 7.7 — End-to-End Workflows, Domain Persistence & Security Verification', () => {
  beforeAll(async () => {
    const pool = getPool();
    userAEmail = `usera_${RUN_TAG}@itsos.test`;
    const userBEmail = `userb_${RUN_TAG}@itsos.test`;
    const adminEmail = `admin_${RUN_TAG}@itsos.test`;

    const regA = await request(app).post('/api/auth/register').send({
      name: 'Stage77 User A',
      email: userAEmail,
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);
    userAId = regA.body.data.user.id;
    userAToken = regA.body.data.access_token;
    createdUserIds.push(userAId);

    const regB = await request(app).post('/api/auth/register').send({
      name: 'Stage77 User B',
      email: userBEmail,
      password: 'Password123!',
    });
    expect(regB.status).toBe(201);
    userBId = regB.body.data.user.id;
    userBToken = regB.body.data.access_token;
    createdUserIds.push(userBId);

    const regAdmin = await request(app).post('/api/auth/register').send({
      name: 'Stage77 Admin',
      email: adminEmail,
      password: 'Password123!',
    });
    expect(regAdmin.status).toBe(201);
    const adminId = regAdmin.body.data.user.id;
    createdUserIds.push(adminId);
    await pool.query("UPDATE users SET role = 'admin' WHERE id = ?", [adminId]);

    const loginAdmin = await request(app).post('/api/auth/login').send({
      email: adminEmail,
      password: 'Password123!',
    });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.data.access_token;

    const intRes = await request(app)
      .get('/api/intersections/INT-001')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(intRes.status).toBe(200);
    int001Id = intRes.body.data.id;
  });

  afterAll(async () => {
    const pool = getPool();
    for (const id of createdReportIds) {
      await pool.query('DELETE FROM reports WHERE id = ?', [id]).catch(() => {});
    }
    for (const code of createdGaCodes) {
      await pool.query('DELETE FROM ga_runs WHERE code = ?', [code]).catch(() => {});
    }
    for (const code of createdRlCodes) {
      await pool.query('DELETE FROM rl_models WHERE code = ?', [code]).catch(() => {});
    }
    for (const id of createdJobIds) {
      await pool.query('DELETE FROM background_jobs WHERE id = ?', [id]).catch(() => {});
    }
    for (const id of createdExperimentIds) {
      await pool.query('DELETE FROM experiments WHERE id = ?', [id]).catch(() => {});
    }
    for (const id of createdVideoIds) {
      await pool.query('DELETE FROM videos WHERE id = ?', [id]).catch(() => {});
    }
    for (const id of createdIntersectionIds) {
      await pool.query('DELETE FROM intersections WHERE id = ?', [id]).catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id IN (?)', [createdUserIds]).catch(() => {});
    }
    for (const dir of createdDirsToClean) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  });

  it('Workflow A: Auth lifecycle, profile update without privilege escalation, password change, and expired JWT rejection', async () => {
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(userAEmail);
    expect(me.body.data.password_hash).toBeUndefined();

    // Strict Zod schema rejects privilege-escalation attempt via role field
    const escalationRes = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Stage77 User A Updated', role: 'admin' });
    expect(escalationRes.status).toBe(400);

    const patchRes = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Stage77 User A Updated' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.name).toBe('Stage77 User A Updated');
    expect(patchRes.body.data.role).toBe('registered_user');

    const pwRes = await request(app)
      .patch('/api/users/change-password')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ current_password: 'Password123!', new_password: 'NewPassword456!' });
    expect(pwRes.status).toBe(200);

    const oldLogin = await request(app).post('/api/auth/login').send({
      email: userAEmail,
      password: 'Password123!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: userAEmail,
      password: 'NewPassword456!',
    });
    expect(newLogin.status).toBe(200);
    userAToken = newLogin.body.data.access_token;

    const expiredToken = jwt.sign(
      { sub: userAId, email: userAEmail, role: 'registered_user' },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
  });

  it('Workflow B: Intersection CRUD, status update, path guard rejection, and cleanup', async () => {
    const list = await request(app)
      .get('/api/intersections')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.items.some((i) => i.code === 'INT-001')).toBe(true);

    // Reject path traversal in network_config_path
    const badPath = await request(app)
      .post('/api/intersections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `INT-BAD-${RUN_TAG.slice(-4)}`,
        name: 'Bad Path Intersection',
        network_config_path: '../../backend/.env',
        net_file: 'intersection.net.xml',
      });
    expect([400, 403]).toContain(badPath.status);

    const code = `INT-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const createRes = await request(app)
      .post('/api/intersections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code,
        name: 'Stage77 Test Intersection',
        network_config_path: 'simulation/configs/medium_traffic.sumocfg',
        net_file: 'intersection.net.xml',
        controller_type: 'fixed_time',
      });
    expect(createRes.status).toBe(201);
    const intId = createRes.body.data.id;
    createdIntersectionIds.push(intId);

    const statusRes = await request(app)
      .patch(`/api/intersections/${intId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Congested' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('Congested');

    const metricsRes = await request(app)
      .get(`/api/intersections/${intId}/metrics`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(metricsRes.status).toBe(200);

    const delRes = await request(app)
      .delete(`/api/intersections/${intId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    createdIntersectionIds.pop();
  });

  it('Workflow C: Video upload, invalid upload rejection, video_analyses domain sync, idempotency, and failed job sync', async () => {
    // 1. Invalid file signature rejected
    const badUpload = await request(app)
      .post('/api/videos')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('video', Buffer.from('not-an-mp4-binary'), {
        filename: `bad_${RUN_TAG}.mp4`,
        contentType: 'video/mp4',
      });
    expect(badUpload.status).toBe(400);

    // 2. Valid MP4 ftyp signature accepted
    const mp4Header = Buffer.from([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02,
      0x00, 0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
    ]);
    const uploadRes = await request(app)
      .post('/api/videos')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('video', mp4Header, {
        filename: `valid_${RUN_TAG}.mp4`,
        contentType: 'video/mp4',
      });
    expect(uploadRes.status).toBe(201);
    const videoId = uploadRes.body.data.id;
    createdVideoIds.push(videoId);

    // 3. Persist video analysis via transactional domainSync and verify idempotency
    const jobId = crypto.randomUUID();
    const jobDir = path.join(PATHS.jobsDir, jobId);
    createdJobIds.push(jobId);
    createdDirsToClean.push(jobDir);
    await fs.mkdir(jobDir, { recursive: true });
    const summaryPath = path.join(jobDir, 'summary.json');
    const annotatedPath = path.join(jobDir, 'annotated.mp4');

    await createJob({
      id: jobId,
      userId: userAId,
      jobType: 'video_analysis',
      videoId,
      outputDir: jobDir,
      commandSummary: 'analyze_video.py --confidence 0.25',
    });

    await syncJobRunning({ jobId, pid: 12345, videoId, commandSummary: 'analyze_video.py' });
    const parsedVideoOutput = {
      video: { fps: 25, width: 1280, height: 720, frame_count: 250, duration_s: 10.0 },
      config: {
        model: 'D:\\My Items\\mydocx\\6th semester\\All Labs\\ML Fundamentals Lab\\Project\\Intelligent-Traffic-Signal-Optimization\\ml-engine\\artifacts\\detector_models\\yolo11n.pt',
        confidence: 0.25,
        img_size: 640,
        frame_skip: 2,
      },
      counts: {
        frames_processed: 125,
        avg_vehicles_per_frame: 6.4,
        min_vehicles_per_frame: 2,
        max_vehicles_per_frame: 12,
        total_frame_detections: 800,
        detections_by_class: { car: 650, truck: 100, bus: 50 },
        unique_tracked_vehicles: 42,
        unique_vehicles_by_class: { car: 34, truck: 5, bus: 3 },
        line_crossing_count: 0,
      },
      density: { level: 'MEDIUM', vehicle_count: 6.4 },
      outputs: { annotated_video: annotatedPath, summary_json: summaryPath },
      wall_time_s: 4.12,
    };

    const sync1 = await syncJobCompleted({
      jobId,
      jobType: 'video_analysis',
      videoId,
      cmd: { resultJsonPath: summaryPath, annotatedVideoPath: annotatedPath },
      parsedOutput: parsedVideoOutput,
    });
    expect(sync1.synced).toBe(true);
    expect(sync1.domainResult.duplicate).toBe(false);

    // Second completion call MUST be skipped (no duplicate row)
    const sync2 = await syncJobCompleted({
      jobId,
      jobType: 'video_analysis',
      videoId,
      cmd: { resultJsonPath: summaryPath, annotatedVideoPath: annotatedPath },
      parsedOutput: parsedVideoOutput,
    });
    expect(sync2.skipped).toBe(true);

    const analysesRes = await request(app)
      .get(`/api/videos/${videoId}/analyses`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(analysesRes.status).toBe(200);
    expect(analysesRes.body.data.analyses).toHaveLength(1);
    expect(analysesRes.body.data.analyses[0].traffic_level).toBe('MEDIUM');
    expect(analysesRes.body.data.analyses[0].detector_version).toBe('yolo11n.pt');
    expect(analysesRes.body.data.analyses[0].unique_tracked_vehicles).toBe(42);

    const vidRes = await request(app)
      .get(`/api/videos/${videoId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(vidRes.status).toBe(200);
    expect(vidRes.body.data.status).toBe('COMPLETED');
    expect(vidRes.body.data.resolution).toBe('1280x720');

    // Delete uploaded test video through API so physical file in backend/storage/uploads/videos is removed
    const delVidRes = await request(app)
      .delete(`/api/videos/${videoId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(delVidRes.status).toBe(200);
    createdVideoIds.pop();
  });

  it(
    'Workflow D & E: Real SUMO evaluation -> simulation_metrics persistence -> NFR-05 immutability -> GA/RL sync -> CSV/PDF reports & IDOR check',
    async () => {
      // 1. Create Experiment 1 (fixed_time, balanced, 60s)
      const exp1Res = await request(app)
        .post('/api/experiments')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          name: `Stage77 Real SUMO Fixed ${RUN_TAG}`,
          intersection_id: int001Id,
          controller_type: 'fixed_time',
          scenario: 'balanced',
          seed: 101,
          seeds: [101],
          simulation_duration: 60,
        });
      expect(exp1Res.status).toBe(201);
      const exp1Id = exp1Res.body.data.id;
      createdExperimentIds.push(exp1Id);

      // Security IDOR check: userB cannot trigger ML job on userA's experiment
      const idorMl = await request(app)
        .post('/api/ml/evaluation/controller')
        .set('Authorization', `Bearer ${userBToken}`)
        .send({
          experiment_id: exp1Id,
          controller: 'fixed_time',
          scenario: 'balanced',
          seeds: [101],
          end_time: 60,
        });
      expect(idorMl.status).toBe(403);

      // 2. Run REAL Python/SUMO evaluate_controller.py through /api/experiments/:id/run
      const runRes = await request(app)
        .post(`/api/experiments/${exp1Id}/run`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ seeds: [101], end_time: 60 });
      expect(runRes.status).toBe(202);
      const realJobId = runRes.body.data.job_id;
      createdJobIds.push(realJobId);
      createdDirsToClean.push(path.join(PATHS.jobsDir, realJobId));

      const doneJob = await pollJobUntilDone(userAToken, realJobId, 45000);
      expect(doneJob.status).toBe('COMPLETED');
      expect(doneJob.exit_code).toBe(0);

      // 3. Verify automatic domain persistence into experiments + simulation_metrics + experiment_logs
      const exp1Details = await request(app)
        .get(`/api/experiments/${exp1Id}/results`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(exp1Details.status).toBe(200);
      expect(exp1Details.body.data.status).toBe('COMPLETED');
      expect(exp1Details.body.data.seed_metrics).toHaveLength(1);
      expect(exp1Details.body.data.seed_metrics[0].seed).toBe(101);
      expect(exp1Details.body.data.aggregate_metrics.throughput).toBeGreaterThanOrEqual(0);
      expect(exp1Details.body.data.logs.some((l) => l.level === 'DONE')).toBe(true);

      // 4. Verify SRS NFR-05 immutability on COMPLETED experiment
      const immutablePatch = await request(app)
        .patch(`/api/experiments/${exp1Id}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ name: 'Should Be Rejected' });
      expect(immutablePatch.status).toBe(409);
      expect(immutablePatch.body.error_code).toBe('EXPERIMENT_IMMUTABLE');

      // 5. Verify GA & RL domain sync persistence + experiment linkage
      const exp2Res = await request(app)
        .post('/api/experiments')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          name: `Stage77 GA Sync ${RUN_TAG}`,
          intersection_id: int001Id,
          controller_type: 'ga',
          scenario: 'balanced',
          seed: 101,
          seeds: [101],
          simulation_duration: 60,
        });
      expect(exp2Res.status).toBe(201);
      const exp2Id = exp2Res.body.data.id;
      createdExperimentIds.push(exp2Id);

      const gaJobId = crypto.randomUUID();
      const gaDir = path.join(PATHS.jobsDir, gaJobId);
      createdJobIds.push(gaJobId);
      createdDirsToClean.push(gaDir);
      await fs.mkdir(gaDir, { recursive: true });
      const gaPlanPath = path.join(gaDir, 'ga_plan.json');
      const gaHistPath = path.join(gaDir, 'ga_history.json');

      await createJob({
        id: gaJobId,
        userId: userAId,
        jobType: 'ga_optimization',
        experimentId: exp2Id,
        outputDir: gaDir,
        commandSummary: 'optimize_ga.py --scenario balanced',
      });
      await syncJobRunning({ jobId: gaJobId, pid: 22222, experimentId: exp2Id });
      const gaSync = await syncJobCompleted({
        jobId: gaJobId,
        jobType: 'ga_optimization',
        experimentId: exp2Id,
        cmd: { planJsonPath: gaPlanPath, resultJsonPath: gaHistPath },
        parsedOutput: {
          plan: {
            scenario: 'balanced',
            g_ns: 29,
            g_ew: 31,
            fitness: -41.5,
            population_size: 8,
            generations: 6,
            crossover_rate: 0.8,
            mutation_rate: 0.15,
            elitism_count: 2,
            tournament_k: 3,
          },
          history: { scenario: 'balanced', history: [{ generation: 1, best_fitness: -41.5 }] },
        },
      });
      expect(gaSync.synced).toBe(true);
      createdGaCodes.push(gaSync.domainResult.code);

      // Verify RL training domain sync into rl_models + idempotency
      const rlJobId = crypto.randomUUID();
      const rlDir = path.join(PATHS.jobsDir, rlJobId);
      createdJobIds.push(rlJobId);
      createdDirsToClean.push(rlDir);
      await fs.mkdir(rlDir, { recursive: true });
      const rlPolicyPath = path.join(rlDir, 'rl_policy.json');
      const rlHistPath = path.join(rlDir, 'rl_history.json');

      await createJob({
        id: rlJobId,
        userId: userAId,
        jobType: 'rl_training',
        outputDir: rlDir,
        commandSummary: 'train_rl.py --scenario balanced --episodes 4',
      });
      await syncJobRunning({ jobId: rlJobId, pid: 22223 });
      const rlSync = await syncJobCompleted({
        jobId: rlJobId,
        jobType: 'rl_training',
        cmd: { policyJsonPath: rlPolicyPath, resultJsonPath: rlHistPath },
        parsedOutput: {
          policy: {
            schema_version: '1.0',
            algorithm: 'tabular_q_learning',
            agent_config: { alpha: 0.1, gamma: 0.95 },
            state_encoder: { queue_bins: [0, 3, 7, 15] },
            metadata: { scenario: 'balanced', episodes: 4, best_episode: 3, best_reward: -5120.5, num_states: 2 },
            q_table: { '0,0,0,0': [0.1, -0.2], '1,0,0,0': [-0.1, 0.3] },
          },
          history: { scenario: 'balanced', history: [{ episode: 1, reward: -6000 }] },
        },
      });
      expect(rlSync.synced).toBe(true);
      createdRlCodes.push(rlSync.domainResult.code);
      const rlSyncDup = await syncJobCompleted({
        jobId: rlJobId,
        jobType: 'rl_training',
        cmd: { policyJsonPath: rlPolicyPath, resultJsonPath: rlHistPath },
        parsedOutput: { policy: {}, history: {} },
      });
      expect(rlSyncDup.skipped).toBe(true);

      // Verify experiment comparison (VAL-05) with two COMPLETED experiments on same intersection+scenario
      const cmpRes = await request(app)
        .get(`/api/experiments/compare?ids=${exp1Id},${exp2Id}`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(cmpRes.status).toBe(200);
      expect(cmpRes.body.data.comparable).toBe(true);
      expect(cmpRes.body.data.experiments).toHaveLength(2);

      // Verify Phase 5 benchmark comparison endpoint
      const phase5Cmp = await request(app)
        .get('/api/optimization/compare?source=phase5')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(phase5Cmp.status).toBe(200);
      expect(phase5Cmp.body.data.source).toBe('phase5_verified_benchmark');

      // 6. Workflow E: Generate CSV and PDF reports from the REAL completed SUMO experiment
      const csvRpt = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          name: `Stage77 Real SUMO CSV ${RUN_TAG}`,
          report_type: 'simulation',
          format: 'CSV',
          experiment_id: exp1Id,
        });
      expect(csvRpt.status).toBe(201);
      createdReportIds.push(csvRpt.body.data.id);

      const csvDl = await request(app)
        .get(`/api/reports/${csvRpt.body.data.id}/download`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(csvDl.status).toBe(200);
      expect(csvDl.text).toContain('avg_waiting_time_s');
      expect(csvDl.text).toContain('101');

      const pdfRpt = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          name: `Stage77 Real SUMO PDF ${RUN_TAG}`,
          report_type: 'simulation',
          format: 'PDF',
          experiment_id: exp1Id,
        });
      expect(pdfRpt.status).toBe(201);
      createdReportIds.push(pdfRpt.body.data.id);

      const pdfDl = await request(app)
        .get(`/api/reports/${pdfRpt.body.data.id}/download`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(pdfDl.status).toBe(200);
      expect(pdfDl.body.toString('utf8', 0, 5)).toBe('%PDF-');

      // Unauthorized download rejected (IDOR)
      const unauthDl = await request(app)
        .get(`/api/reports/${pdfRpt.body.data.id}/download`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(unauthDl.status).toBe(403);

      // Delete reports cleanly
      const delCsv = await request(app)
        .delete(`/api/reports/${csvRpt.body.data.id}`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(delCsv.status).toBe(200);
      const delPdf = await request(app)
        .delete(`/api/reports/${pdfRpt.body.data.id}`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(delPdf.status).toBe(200);
      createdReportIds.length = 0;
    },
    60000
  );

  it('Reliability & Security: SQLi parameterization, failed job domain sync, and stale job recovery', async () => {
    // SQL injection payload in search query safely returns 200 without leaking or breaking SQL
    const sqliRes = await request(app)
      .get("/api/experiments?search=' OR '1'='1")
      .set('Authorization', `Bearer ${userAToken}`);
    expect(sqliRes.status).toBe(200);
    expect(Array.isArray(sqliRes.body.data.items)).toBe(true);

    // Failed job must mark experiment FAILED and NOT create misleading simulation_metrics
    const expFailRes = await request(app)
      .post('/api/experiments')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: `Stage77 Fail Test ${RUN_TAG}`,
        intersection_id: int001Id,
        controller_type: 'fixed_time',
        scenario: 'balanced',
        seed: 77,
        simulation_duration: 60,
      });
    expect(expFailRes.status).toBe(201);
    const expFailId = expFailRes.body.data.id;
    createdExperimentIds.push(expFailId);

    const failJobId = crypto.randomUUID();
    createdJobIds.push(failJobId);
    await createJob({
      id: failJobId,
      userId: userAId,
      jobType: 'simulation',
      experimentId: expFailId,
      outputDir: path.join(PATHS.jobsDir, failJobId),
      commandSummary: 'evaluate_controller.py --fail-sim',
    });
    await syncJobRunning({ jobId: failJobId, pid: 33333, experimentId: expFailId });
    await syncJobTerminalError({
      jobId: failJobId,
      targetStatus: 'FAILED',
      exitCode: 2,
      errorMessage: 'Simulated process crash',
      experimentId: expFailId,
    });

    const failedExp = await request(app)
      .get(`/api/experiments/${expFailId}/results`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(failedExp.status).toBe(200);
    expect(failedExp.body.data.status).toBe('FAILED');
    expect(failedExp.body.data.seed_metrics).toHaveLength(0);

    // Stale job recovery transitions RUNNING job + RUNNING experiment to FAILED
    const expStaleRes = await request(app)
      .post('/api/experiments')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: `Stage77 Stale Recovery ${RUN_TAG}`,
        intersection_id: int001Id,
        controller_type: 'fixed_time',
        scenario: 'balanced',
        seed: 78,
        simulation_duration: 60,
      });
    const expStaleId = expStaleRes.body.data.id;
    createdExperimentIds.push(expStaleId);

    const staleJobId = crypto.randomUUID();
    createdJobIds.push(staleJobId);
    await createJob({
      id: staleJobId,
      userId: userAId,
      jobType: 'simulation',
      experimentId: expStaleId,
      outputDir: path.join(PATHS.jobsDir, staleJobId),
      commandSummary: 'evaluate_controller.py --stale',
    });
    await syncJobRunning({ jobId: staleJobId, pid: 44444, experimentId: expStaleId });

    const recoveredCount = await recoverStaleJobs();
    expect(recoveredCount).toBeGreaterThanOrEqual(1);

    const recoveredJob = await findJobById(staleJobId);
    expect(recoveredJob.status).toBe('FAILED');
    expect(recoveredJob.error_message).toContain('server restart');

    const recoveredExp = await request(app)
      .get(`/api/experiments/${expStaleId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(recoveredExp.body.data.status).toBe('FAILED');
  });

  it(
    'Real SUMO/TraCI GA Controller: auto-resolves verified GA plan when ga_plan_path omitted, validates missing path, and runs real GA evaluation',
    async () => {
      // 1. Missing explicit ga_plan_path on disk rejected with 400 before spawning Python
      const missingRes = await request(app)
        .post('/api/ml/evaluation/controller')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          controller: 'ga',
          scenario: 'balanced',
          seeds: [101],
          end_time: 60,
          ga_plan_path: 'ml-engine/artifacts/ga_best_plans/does_not_exist.json',
        });
      expect(missingRes.status).toBe(400);
      expect(missingRes.body.error_code).toBe('MISSING_POLICY_ARTIFACT');

      // 2. Omitting ga_plan_path auto-resolves verified GA-PHASE5-BAL plan and runs REAL SUMO/TraCI
      const gaEvalRes = await request(app)
        .post('/api/ml/evaluation/controller')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          controller: 'ga',
          scenario: 'balanced',
          seeds: [101],
          end_time: 60,
        });
      expect(gaEvalRes.status).toBe(202);
      const gaJobId = gaEvalRes.body.data.job_id;
      createdJobIds.push(gaJobId);
      createdDirsToClean.push(path.join(PATHS.jobsDir, gaJobId));

      const doneGaJob = await pollJobUntilDone(userAToken, gaJobId, 45000);
      expect(doneGaJob.status).toBe('COMPLETED');
      expect(doneGaJob.exit_code).toBe(0);
      expect(doneGaJob.result?.controller).toBe('ga');
      expect(Array.isArray(doneGaJob.result?.episodes)).toBe(true);
      expect(doneGaJob.result.episodes).toHaveLength(1);

      const ep = doneGaJob.result.episodes[0];
      expect(ep.controller).toBe('ga');
      expect(ep.scenario).toBe('balanced');
      expect(ep.seed).toBe(101);
      expect(Number(ep.vehicles_departed)).toBeGreaterThan(0);
      expect(String(ep.params)).toContain('28');
      expect(String(ep.params)).toContain('31');
    },
    60000
  );
});
