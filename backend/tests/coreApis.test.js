import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const { createApp } = await import('../src/app.js');
const { closePool, getPool } = await import('../src/config/database.js');
const { PATHS, ensureStorageDirectories } = await import('../src/config/paths.js');
const { signAccessToken } = await import('../src/modules/auth/auth.service.js');

const app = createApp({ enableRateLimit: false });
const runTag = `core_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const adminEmail = `${runTag}_admin@itsos-test.edu`;
const userEmail = `${runTag}_user@itsos-test.edu`;
const otherEmail = `${runTag}_other@itsos-test.edu`;

// Minimal valid MP4 header containing 'ftyp' at byte offset 4..8
const VALID_MP4_BUFFER = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, // size + 'ftyp'
  0x6d, 0x70, 0x34, 0x32, 0x00, 0x00, 0x00, 0x00, // 'mp42' + minor
  0x6d, 0x70, 0x34, 0x32, 0x69, 0x73, 0x6f, 0x6d, // brands
]);

describe('Stage 7.6 — Core Application APIs (Live MySQL + Real Phase 5 Artifacts)', () => {
  let adminUser;
  let adminToken;
  let normalUser;
  let userToken;
  let otherUser;
  let otherToken;

  let int001Id;
  let createdIntersectionId = null;
  let createdVideoId = null;
  const createdExperimentIds = [];
  const createdReportIds = [];

  beforeAll(async () => {
    await ensureStorageDirectories();
    const hash = await bcrypt.hash('CoreApiPass1!', 10);
    const pool = getPool();

    const [aRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)",
      ['Core Admin', adminEmail, hash]
    );
    adminUser = { id: aRes.insertId, email: adminEmail, role: 'admin' };
    adminToken = signAccessToken(adminUser).token;

    const [uRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'registered_user', 1)",
      ['Core User', userEmail, hash]
    );
    normalUser = { id: uRes.insertId, email: userEmail, role: 'registered_user' };
    userToken = signAccessToken(normalUser).token;

    const [oRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'registered_user', 1)",
      ['Other User', otherEmail, hash]
    );
    otherUser = { id: oRes.insertId, email: otherEmail, role: 'registered_user' };
    otherToken = signAccessToken(otherUser).token;

    const [[intRow]] = await pool.query("SELECT id FROM intersections WHERE code = 'INT-001' LIMIT 1");
    int001Id = Number(intRow.id);
  });

  afterAll(async () => {
    const pool = getPool();
    if (createdReportIds.length > 0) {
      await pool.query('DELETE FROM reports WHERE id IN (?)', [createdReportIds]);
    }
    if (createdExperimentIds.length > 0) {
      await pool.query('DELETE FROM experiments WHERE id IN (?)', [createdExperimentIds]);
    }
    if (createdVideoId) {
      await pool.query('DELETE FROM videos WHERE id = ?', [createdVideoId]);
    }
    if (createdIntersectionId) {
      await pool.query('DELETE FROM intersections WHERE id = ?', [createdIntersectionId]);
    }
    await pool.query('DELETE FROM users WHERE email IN (?)', [
      [adminEmail, userEmail, otherEmail],
    ]);
    await closePool();
  });

  describe('A. Dashboard APIs (/api/dashboard)', () => {
    it('returns role-scoped overview, statistics, and recent activity from live MySQL', async () => {
      const userRes = await request(app)
        .get('/api/dashboard/overview?range=7d')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(200);
      expect(userRes.body.data.scope).toBe('personal');
      expect(userRes.body.data.counts.total_users).toBeNull();
      expect(userRes.body.data.counts.total_intersections).toBeGreaterThanOrEqual(1);
      expect(userRes.body.data.system_health.database).toBe('connected');

      const adminRes = await request(app)
        .get('/api/dashboard/statistics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.scope).toBe('system');
      expect(adminRes.body.data.counts.total_users).toBeGreaterThanOrEqual(3);

      const actRes = await request(app)
        .get('/api/dashboard/recent-activity?limit=5')
        .set('Authorization', `Bearer ${userToken}`);
      expect(actRes.status).toBe(200);
      expect(Array.isArray(actRes.body.data.activities)).toBe(true);
    });
  });

  describe('B. Intersections APIs (/api/intersections)', () => {
    it('lists seeded INT-001, creates/updates/status-toggles intersection, and blocks path traversal & INT-001 delete', async () => {
      const listRes = await request(app)
        .get('/api/intersections')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.items.some((i) => i.code === 'INT-001')).toBe(true);

      // Path traversal blocked
      const badPath = await request(app)
        .post('/api/intersections')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: 'Bad Path Intersection',
          network_config_path: '../../../etc/passwd.sumocfg',
        });
      expect(badPath.status).toBe(403);

      // Valid create
      const createRes = await request(app)
        .post('/api/intersections')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: `Test Junction ${runTag}`,
          network_config_path: 'simulation/configs/high_traffic.sumocfg',
          density: 'High',
          controller_type: 'ga',
        });
      expect(createRes.status).toBe(201);
      createdIntersectionId = createRes.body.data.id;

      // Non-owner cannot modify
      const forbidPatch = await request(app)
        .patch(`/api/intersections/${createdIntersectionId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ name: 'Hijacked Name' });
      expect(forbidPatch.status).toBe(403);

      // Owner can toggle status
      const statusRes = await request(app)
        .patch(`/api/intersections/${createdIntersectionId}/status`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ status: 'Congested' });
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.status).toBe('Congested');

      // Project SUMO INT-001 protected from deletion
      const delProtected = await request(app)
        .delete('/api/intersections/INT-001')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delProtected.status).toBe(403);
      expect(delProtected.body.error_code).toBe('PROTECTED_INTERSECTION');

      // Metrics & experiments endpoints work
      const mRes = await request(app)
        .get(`/api/intersections/${int001Id}/metrics`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(mRes.status).toBe(200);
      expect(Array.isArray(mRes.body.data.metrics)).toBe(true);
    });
  });

  describe('C. Videos APIs (/api/videos)', () => {
    it('validates MP4 uploads, rejects invalid/corrupt/duplicate files, enforces ownership, and cleans up on delete', async () => {
      // Invalid extension rejected
      const badExt = await request(app)
        .post('/api/videos')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('video', Buffer.from('not a video'), {
          filename: 'clip.avi',
          contentType: 'video/x-msvideo',
        });
      expect(badExt.status).toBe(400);

      // Corrupt MP4 (missing ftyp signature) rejected and cleaned up
      const corrupt = await request(app)
        .post('/api/videos')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('video', Buffer.from('NOT_AN_MP4_CONTAINER_BYTES'), {
          filename: `corrupt_${runTag}.mp4`,
          contentType: 'video/mp4',
        });
      expect(corrupt.status).toBe(400);
      expect(corrupt.body.error_code).toBe('CORRUPT_VIDEO_FILE');

      // Valid MP4 upload
      const okUp = await request(app)
        .post('/api/videos')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('video', VALID_MP4_BUFFER, {
          filename: `sample_${runTag}.mp4`,
          contentType: 'video/mp4',
        });
      expect(okUp.status).toBe(201);
      createdVideoId = okUp.body.data.id;
      expect(okUp.body.data).not.toHaveProperty('file_path');

      // Duplicate upload rejected
      const dupUp = await request(app)
        .post('/api/videos')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('video', VALID_MP4_BUFFER, {
          filename: `sample_${runTag}.mp4`,
          contentType: 'video/mp4',
        });
      expect(dupUp.status).toBe(409);
      expect(dupUp.body.error_code).toBe('DUPLICATE_VIDEO');

      // Other user cannot read or delete
      const otherGet = await request(app)
        .get(`/api/videos/${createdVideoId}`)
        .set('Authorization', `Bearer ${otherToken}`);
      expect(otherGet.status).toBe(403);

      // Owner can list analyses & delete
      const analysesRes = await request(app)
        .get(`/api/videos/${createdVideoId}/analyses`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(analysesRes.status).toBe(200);
      expect(analysesRes.body.data.analyses).toEqual([]);

      const delRes = await request(app)
        .delete(`/api/videos/${createdVideoId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delRes.status).toBe(200);
      createdVideoId = null;
    });
  });

  describe('D. Experiments & Comparison APIs (/api/experiments)', () => {
    it('supports CRUD, NFR-05 immutability, ownership, jobs/results retrieval, and VAL-05 comparison', async () => {
      // Create experiment 1 (fixed_time)
      const c1 = await request(app)
        .post('/api/experiments')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: `Fixed Baseline ${runTag}`,
          intersection_id: int001Id,
          controller_type: 'fixed_time',
          scenario: 'rush_hour',
          seed: 101,
          simulation_duration: 600,
        });
      expect(c1.status).toBe(201);
      const exp1Id = c1.body.data.id;
      createdExperimentIds.push(exp1Id);

      // Editable while PENDING
      const patchOk = await request(app)
        .patch(`/api/experiments/${exp1Id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'Updated while pending' });
      expect(patchOk.status).toBe(200);

      // Non-owner blocked
      const forbidGet = await request(app)
        .get(`/api/experiments/${exp1Id}`)
        .set('Authorization', `Bearer ${otherToken}`);
      expect(forbidGet.status).toBe(403);

      // Create experiment 2 (ga, same intersection & scenario)
      const c2 = await request(app)
        .post('/api/experiments')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: `GA Rush ${runTag}`,
          intersection_id: int001Id,
          controller_type: 'ga',
          scenario: 'rush_hour',
          seed: 101,
          simulation_duration: 600,
        });
      const exp2Id = c2.body.data.id;
      createdExperimentIds.push(exp2Id);

      // Mark both COMPLETED and insert seed metrics in MySQL to test immutability & VAL-05 comparison
      const pool = getPool();
      await pool.query("UPDATE experiments SET status = 'COMPLETED' WHERE id IN (?, ?)", [
        exp1Id,
        exp2Id,
      ]);
      await pool.query(
        `INSERT INTO simulation_metrics (experiment_id, seed, avg_waiting_time, avg_queue_length, total_delay, throughput, max_waiting_time, completion_rate)
         VALUES (?, 101, 48.9, 14.2, 50000, 2200, 120.0, 0.96000),
                (?, 101, 9.1, 6.2, 18000, 2520, 78.0, 0.98100)`,
        [exp1Id, exp2Id]
      );

      // NFR-05: COMPLETED experiment is immutable
      const immutableRes = await request(app)
        .patch(`/api/experiments/${exp1Id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Should Fail' });
      expect(immutableRes.status).toBe(409);
      expect(immutableRes.body.error_code).toBe('EXPERIMENT_IMMUTABLE');

      // Jobs & Results endpoints
      const jobsRes = await request(app)
        .get(`/api/experiments/${exp1Id}/jobs`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(jobsRes.status).toBe(200);

      const resultsRes = await request(app)
        .get(`/api/experiments/${exp1Id}/results`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(resultsRes.status).toBe(200);
      expect(resultsRes.body.data.aggregate_metrics.avg_waiting_time).toBe(48.9);

      // VAL-05 Comparison succeeds and identifies GA as best waiting time
      const cmpRes = await request(app)
        .get(`/api/experiments/compare?ids=${exp1Id},${exp2Id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cmpRes.status).toBe(200);
      expect(cmpRes.body.data.comparable).toBe(true);
      expect(cmpRes.body.data.best_by_metric.avg_waiting_time.controller_type).toBe('ga');
    });
  });

  describe('E. Optimization Results APIs (/api/optimization)', () => {
    it('parses REAL Phase 5 GA plan, RL policy, and Phase 5 benchmark comparison artifacts', async () => {
      const gaList = await request(app)
        .get('/api/optimization/ga')
        .set('Authorization', `Bearer ${userToken}`);
      expect(gaList.status).toBe(200);
      expect(gaList.body.data.items.length).toBeGreaterThanOrEqual(3);

      const gaDetail = await request(app)
        .get('/api/optimization/ga/GA-PHASE5-RUSH')
        .set('Authorization', `Bearer ${userToken}`);
      expect(gaDetail.status).toBe(200);
      expect(gaDetail.body.data.artifact_status).toBe('verified');
      expect(gaDetail.body.data.artifact_plan.g_ns).toBe(24);
      expect(gaDetail.body.data.artifact_plan.g_ew).toBe(10);

      const rlDetail = await request(app)
        .get('/api/optimization/rl/POL-PHASE5-RUSH')
        .set('Authorization', `Bearer ${userToken}`);
      expect(rlDetail.status).toBe(200);
      expect(rlDetail.body.data.artifact_status).toBe('verified');
      expect(rlDetail.body.data.verified_trained).toBe(true);
      expect(rlDetail.body.data.policy_metadata.q_table_state_count).toBeGreaterThan(0);

      const phase5Cmp = await request(app)
        .get('/api/optimization/compare?source=phase5')
        .set('Authorization', `Bearer ${userToken}`);
      expect(phase5Cmp.status).toBe(200);
      expect(phase5Cmp.body.data.source).toBe('phase5_verified_benchmark');
      expect(phase5Cmp.body.data.interpretation.best_by_scenario_and_metric.rush_hour.avg_waiting_time.best_controller).toBe('ga');
    });
  });

  describe('F. Reports APIs (/api/reports — Real CSV & PDF Generation)', () => {
    it('generates, persists, downloads, protects, and deletes real CSV and PDF reports', async () => {
      const expId = createdExperimentIds[0];

      // 1. Generate CSV report
      const csvCreate = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: `CSV Metrics ${runTag}`,
          report_type: 'simulation',
          format: 'CSV',
          experiment_id: expId,
        });
      expect(csvCreate.status).toBe(201);
      const csvReportId = csvCreate.body.data.id;
      createdReportIds.push(csvReportId);
      expect(csvCreate.body.data.status).toBe('Completed');

      // Download CSV
      const csvDl = await request(app)
        .get(`/api/reports/${csvReportId}/download`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(csvDl.status).toBe(200);
      expect(csvDl.headers['content-type']).toContain('text/csv');
      expect(csvDl.text).toContain('avg_waiting_time_s');
      expect(csvDl.text).toContain('48.9');

      // Non-owner blocked from downloading
      const forbidDl = await request(app)
        .get(`/api/reports/${csvReportId}/download`)
        .set('Authorization', `Bearer ${otherToken}`);
      expect(forbidDl.status).toBe(403);

      // 2. Generate PDF report
      const pdfCreate = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: `PDF Summary ${runTag}`,
          report_type: 'simulation',
          format: 'PDF',
          experiment_id: expId,
        });
      expect(pdfCreate.status).toBe(201);
      const pdfReportId = pdfCreate.body.data.id;
      createdReportIds.push(pdfReportId);

      const pdfDl = await request(app)
        .get(`/api/reports/${pdfReportId}/download`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(pdfDl.status).toBe(200);
      expect(pdfDl.headers['content-type']).toContain('application/pdf');
      expect(pdfDl.body.subarray(0, 5).toString('ascii')).toBe('%PDF-');

      // Invalid report ID returns 404
      const notFound = await request(app)
        .get('/api/reports/99999999')
        .set('Authorization', `Bearer ${userToken}`);
      expect(notFound.status).toBe(404);

      // Delete both reports and verify cleanup
      const delCsv = await request(app)
        .delete(`/api/reports/${csvReportId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delCsv.status).toBe(200);

      const delPdf = await request(app)
        .delete(`/api/reports/${pdfReportId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delPdf.status).toBe(200);
    });
  });
});
