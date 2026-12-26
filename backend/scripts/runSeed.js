import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';
import { PATHS } from '../src/config/paths.js';
import { logger } from '../src/utils/logger.js';

const BCRYPT_ROUNDS = 12;

async function upsertUserFromEnv(conn, { email, name, password, role }) {
  if (!email || !password) {
    logger.info('Skipping optional user seed (credentials not provided in environment)', { role });
    return null;
  }
  if (password.length < 8) {
    throw new Error(`Seed password for role "${role}" must be at least 8 characters.`);
  }

  const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length > 0) {
    logger.info('Seed user already exists (idempotent skip)', { role, email });
    return existing[0].id;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const [result] = await conn.query(
    'INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)',
    [name, email, passwordHash, role]
  );
  logger.info('Seeded user account with bcrypt hash', { role, email, userId: result.insertId });
  return result.insertId;
}

async function seedVerifiedSampleVideo(conn, adminUserId) {
  if (!adminUserId) {
    logger.info('Skipping sample video seed (no admin user available yet)');
    return;
  }

  const sampleRelPath =
    'datasets/raw/aicity2021/track1_vehicle_counting/extracted/AIC21_Track1_Vehicle_Counting/counting_gt_sample/counting_example_cam_5_1min.mp4';
  const annotatedRelPath =
    'datasets/processed/video_analysis/counting_example_cam_5_1min_annotated.mp4';
  const summaryRelPath =
    'datasets/processed/video_analysis/counting_example_cam_5_1min_annotated.json';

  const sampleAbs = path.join(PATHS.projectRoot, sampleRelPath);
  const summaryAbs = path.join(PATHS.projectRoot, summaryRelPath);

  try {
    const stat = await fs.stat(sampleAbs);
    const summaryRaw = await fs.readFile(summaryAbs, 'utf8');
    const summary = JSON.parse(summaryRaw);

    await conn.query(
      `INSERT INTO videos (
        code, user_id, original_name, file_path, mime_type, size_bytes,
        duration_seconds, fps, resolution, status, is_sample
      ) VALUES (?, ?, ?, ?, 'video/mp4', ?, ?, ?, ?, 'COMPLETED', 1)
      ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP`,
      [
        'VID-SAMPLE-001',
        adminUserId,
        'counting_example_cam_5_1min.mp4',
        sampleRelPath,
        stat.size,
        summary.video?.duration_s ?? 60.0,
        summary.video?.fps ?? 10.0,
        summary.video ? `${summary.video.width}x${summary.video.height}` : null,
      ]
    );

    const [[videoRow]] = await conn.query('SELECT id FROM videos WHERE code = ?', [
      'VID-SAMPLE-001',
    ]);
    const [[existingAnalysis]] = await conn.query(
      'SELECT id FROM video_analyses WHERE video_id = ? LIMIT 1',
      [videoRow.id]
    );

    if (!existingAnalysis) {
      await conn.query(
        `INSERT INTO video_analyses (
          video_id, detector_version, confidence_threshold, img_size, frame_skip,
          frames_processed, avg_vehicles_per_frame, min_vehicles_per_frame,
          max_vehicles_per_frame, total_frame_detections, unique_tracked_vehicles,
          vehicle_counts_json, traffic_level, density_score,
          annotated_video_path, summary_json_path, wall_time_s
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          videoRow.id,
          'yolo11n.pt',
          summary.config?.confidence ?? 0.25,
          summary.config?.img_size ?? 640,
          summary.config?.frame_skip ?? 2,
          summary.counts?.frames_processed ?? 0,
          summary.counts?.avg_vehicles_per_frame ?? 0,
          summary.counts?.min_vehicles_per_frame ?? 0,
          summary.counts?.max_vehicles_per_frame ?? 0,
          summary.counts?.total_frame_detections ?? 0,
          summary.counts?.unique_tracked_vehicles ?? null,
          JSON.stringify({
            detections_by_class: summary.counts?.detections_by_class ?? {},
            unique_vehicles_by_class: summary.counts?.unique_vehicles_by_class ?? {},
            line_crossing_count: summary.counts?.line_crossing_count ?? 0,
          }),
          summary.density?.level ?? 'MEDIUM',
          summary.density?.vehicle_count ?? 0,
          annotatedRelPath,
          summaryRelPath,
          summary.wall_time_s ?? null,
        ]
      );
      logger.info('Seeded verified sample video & analysis metadata', { code: 'VID-SAMPLE-001' });
    } else {
      logger.info('Verified sample video analysis already seeded (idempotent skip)');
    }
  } catch (err) {
    logger.warn('Sample video or summary JSON not found; skipping sample video seed', {
      error: err.message,
    });
  }
}

export async function runSeed() {
  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    multipleStatements: true,
  });

  try {
    const adminId = await upsertUserFromEnv(conn, {
      email: process.env.SEED_ADMIN_EMAIL || 'admin@itsos-lab.edu',
      name: process.env.SEED_ADMIN_NAME || 'ITSOS Administrator',
      password: process.env.SEED_ADMIN_PASSWORD || '',
      role: 'admin',
    });

    await upsertUserFromEnv(conn, {
      email: process.env.SEED_USER_EMAIL || 'researcher@itsos-lab.edu',
      name: process.env.SEED_USER_NAME || 'ITSOS Researcher',
      password: process.env.SEED_USER_PASSWORD || '',
      role: 'registered_user',
    });

    const seedSql = await fs.readFile(PATHS.seedSqlFile, 'utf8');
    await conn.query(seedSql);
    logger.info('Executed idempotent database/seed.sql');

    let effectiveAdminId = adminId;
    if (!effectiveAdminId) {
      const [admins] = await conn.query(
        "SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1"
      );
      effectiveAdminId = admins[0]?.id ?? null;
    }

    await seedVerifiedSampleVideo(conn, effectiveAdminId);
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(PATHS.backendRoot, 'scripts/runSeed.js')) {
  runSeed()
    .then(() => {
      logger.info('Database seed completed successfully');
      process.exit(0);
    })
    .catch((err) => {
      logger.error('Database seed failed', { error: err.message });
      process.exit(1);
    });
}
