import path from 'node:path';
import { withTransaction } from '../../config/database.js';
import { PATHS } from '../../config/paths.js';

function toRelativePosix(absOrRelPath, projectRoot = PATHS.projectRoot) {
  if (!absOrRelPath) return null;
  const resolved = path.isAbsolute(absOrRelPath)
    ? absOrRelPath
    : path.resolve(projectRoot, absOrRelPath);
  return path.relative(projectRoot, resolved).replace(/\\/g, '/');
}

function toFiniteNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toNullableNumber(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizeTrafficLevel(level) {
  const upper = String(level || 'LOW').toUpperCase();
  if (upper === 'LOW' || upper === 'MEDIUM' || upper === 'HIGH') {
    return upper;
  }
  return 'LOW';
}

export async function syncJobRunning({
  jobId,
  pid = null,
  experimentId = null,
  videoId = null,
  commandSummary = '',
}) {
  return withTransaction(async (conn) => {
    const [res] = await conn.query(
      `UPDATE background_jobs
       SET status = 'RUNNING', progress_pct = 10, pid = ?, started_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'QUEUED'`,
      [pid, jobId]
    );

    if (res.affectedRows === 0) {
      return { transitioned: false };
    }

    if (videoId !== null && videoId !== undefined) {
      await conn.query(
        `UPDATE videos
         SET status = 'PROCESSING', error_message = NULL
         WHERE id = ?`,
        [videoId]
      );
    }

    if (experimentId !== null && experimentId !== undefined) {
      await conn.query(
        `UPDATE experiments
         SET status = 'RUNNING',
             started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
             error_message = NULL
         WHERE id = ?`,
        [experimentId]
      );
      await conn.query(
        `INSERT INTO experiment_logs (experiment_id, level, message)
         VALUES (?, 'INFO', ?)`,
        [experimentId, `Background job ${jobId} started (${commandSummary || 'ML execution'})`]
      );
    }

    return { transitioned: true };
  });
}

async function persistVideoAnalysis(conn, { videoId, cmd, parsedOutput, projectRoot }) {
  if (videoId === null || videoId === undefined) return null;

  const summaryRel = toRelativePosix(cmd.resultJsonPath, projectRoot);
  const annotatedRel = toRelativePosix(
    cmd.annotatedVideoPath || parsedOutput?.outputs?.annotated_video,
    projectRoot
  );

  // Idempotency guard: never insert duplicate video_analyses for the same job artifact
  const [existing] = await conn.query(
    'SELECT id FROM video_analyses WHERE video_id = ? AND summary_json_path = ? LIMIT 1',
    [videoId, summaryRel]
  );
  if (existing.length > 0) {
    return { analysisId: Number(existing[0].id), duplicate: true };
  }

  const cfg = parsedOutput.config || {};
  const counts = parsedOutput.counts || {};
  const density = parsedOutput.density || {};
  const videoMeta = parsedOutput.video || {};

  const confidence = Math.min(1, Math.max(0.001, toFiniteNumber(cfg.confidence, 0.25)));
  const rawModel = String(cfg.model || 'yolo11n.pt').trim().replace(/\\/g, '/');
  const detectorVersion = (path.posix.basename(rawModel) || 'yolo11n.pt').slice(0, 120);
  const vehicleCountsPayload = {
    detections_by_class: counts.detections_by_class || {},
    unique_vehicles_by_class: counts.unique_vehicles_by_class ?? null,
    line_crossing_count: counts.line_crossing_count ?? 0,
  };

  const [insertRes] = await conn.query(
    `INSERT INTO video_analyses (
      video_id, detector_version, confidence_threshold, img_size, frame_skip,
      frames_processed, avg_vehicles_per_frame, min_vehicles_per_frame, max_vehicles_per_frame,
      total_frame_detections, unique_tracked_vehicles, vehicle_counts_json,
      traffic_level, density_score, annotated_video_path, summary_json_path, wall_time_s
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      videoId,
      detectorVersion,
      confidence,
      Math.max(1, Math.round(toFiniteNumber(cfg.img_size, 640))),
      Math.max(1, Math.round(toFiniteNumber(cfg.frame_skip, 1))),
      Math.max(0, Math.round(toFiniteNumber(counts.frames_processed, 0))),
      toFiniteNumber(counts.avg_vehicles_per_frame, 0),
      Math.max(0, Math.round(toFiniteNumber(counts.min_vehicles_per_frame, 0))),
      Math.max(0, Math.round(toFiniteNumber(counts.max_vehicles_per_frame, 0))),
      Math.max(0, Math.round(toFiniteNumber(counts.total_frame_detections, 0))),
      counts.unique_tracked_vehicles !== null && counts.unique_tracked_vehicles !== undefined
        ? Math.max(0, Math.round(toFiniteNumber(counts.unique_tracked_vehicles, 0)))
        : null,
      JSON.stringify(vehicleCountsPayload),
      normalizeTrafficLevel(density.level),
      toFiniteNumber(density.vehicle_count, counts.avg_vehicles_per_frame ?? 0),
      annotatedRel,
      summaryRel,
      toNullableNumber(parsedOutput.wall_time_s),
    ]
  );

  const width = toNullableNumber(videoMeta.width);
  const height = toNullableNumber(videoMeta.height);
  const resolution = width && height ? `${Math.round(width)}x${Math.round(height)}` : null;

  await conn.query(
    `UPDATE videos
     SET status = 'COMPLETED',
         duration_seconds = COALESCE(?, duration_seconds),
         fps = COALESCE(?, fps),
         resolution = COALESCE(?, resolution),
         error_message = NULL
     WHERE id = ?`,
    [
      toNullableNumber(videoMeta.duration_s),
      toNullableNumber(videoMeta.fps),
      resolution,
      videoId,
    ]
  );

  return { analysisId: Number(insertRes.insertId), duplicate: false };
}

async function persistSimulationMetrics(conn, { jobId, experimentId, parsedOutput }) {
  if (experimentId === null || experimentId === undefined) return null;

  const episodes = Array.isArray(parsedOutput?.episodes) ? parsedOutput.episodes : [];
  let persistedCount = 0;

  for (const ep of episodes) {
    const seed = Math.round(toFiniteNumber(ep.seed, 0));
    await conn.query(
      `INSERT INTO simulation_metrics (
        experiment_id, seed, avg_waiting_time, avg_queue_length, total_delay,
        throughput, max_waiting_time, completion_rate, avg_travel_time, avg_speed,
        vehicles_departed, vehicles_completed, vehicles_pending, rejected_switches,
        wall_time_s, raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        avg_waiting_time = VALUES(avg_waiting_time),
        avg_queue_length = VALUES(avg_queue_length),
        total_delay = VALUES(total_delay),
        throughput = VALUES(throughput),
        max_waiting_time = VALUES(max_waiting_time),
        completion_rate = VALUES(completion_rate),
        avg_travel_time = VALUES(avg_travel_time),
        avg_speed = VALUES(avg_speed),
        vehicles_departed = VALUES(vehicles_departed),
        vehicles_completed = VALUES(vehicles_completed),
        vehicles_pending = VALUES(vehicles_pending),
        rejected_switches = VALUES(rejected_switches),
        wall_time_s = VALUES(wall_time_s),
        raw_json = VALUES(raw_json)`,
      [
        experimentId,
        seed,
        toFiniteNumber(ep.avg_waiting_time, 0),
        toFiniteNumber(ep.avg_queue_length, 0),
        toFiniteNumber(ep.total_delay, 0),
        Math.max(0, Math.round(toFiniteNumber(ep.throughput, 0))),
        toFiniteNumber(ep.max_waiting_time, 0),
        Math.min(1, Math.max(0, toFiniteNumber(ep.completion_rate, 0))),
        toNullableNumber(ep.avg_travel_time),
        toNullableNumber(ep.avg_speed),
        ep.vehicles_departed !== undefined && ep.vehicles_departed !== null
          ? Math.max(0, Math.round(toFiniteNumber(ep.vehicles_departed, 0)))
          : null,
        ep.vehicles_completed !== undefined && ep.vehicles_completed !== null
          ? Math.max(0, Math.round(toFiniteNumber(ep.vehicles_completed, 0)))
          : null,
        ep.vehicles_pending !== undefined && ep.vehicles_pending !== null
          ? Math.max(0, Math.round(toFiniteNumber(ep.vehicles_pending, 0)))
          : null,
        Math.max(0, Math.round(toFiniteNumber(ep.rejected_switches, 0))),
        toNullableNumber(ep.wall_time_s),
        JSON.stringify(ep),
      ]
    );
    persistedCount += 1;
  }

  await conn.query(
    `UPDATE experiments
     SET status = 'COMPLETED', completed_at = CURRENT_TIMESTAMP, error_message = NULL
     WHERE id = ?`,
    [experimentId]
  );

  await conn.query(
    `INSERT INTO experiment_logs (experiment_id, level, message)
     VALUES (?, 'DONE', ?)`,
    [
      experimentId,
      `Simulation job ${jobId} completed; persisted ${persistedCount} seed metric record(s).`,
    ]
  );

  return { persistedCount };
}

async function persistGaOptimization(conn, { jobId, experimentId, cmd, parsedOutput, projectRoot }) {
  const plan = parsedOutput?.plan || {};
  const history = parsedOutput?.history || {};
  const planRel = toRelativePosix(cmd.planJsonPath, projectRoot);
  const historyRel = toRelativePosix(cmd.resultJsonPath, projectRoot);

  const [existing] = await conn.query('SELECT id FROM ga_runs WHERE plan_path = ? LIMIT 1', [
    planRel,
  ]);
  if (existing.length > 0) {
    return { gaRunId: Number(existing[0].id), duplicate: true };
  }

  const code = `GA-${String(jobId).replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const scenario = plan.scenario || history.scenario || 'balanced';
  const pop = Math.min(500, Math.max(4, Math.round(toFiniteNumber(plan.population_size, 12))));
  const gens = Math.min(1000, Math.max(1, Math.round(toFiniteNumber(plan.generations, 10))));
  const mutRate = Math.min(1, Math.max(0, toFiniteNumber(plan.mutation_rate, 0.15)));
  const crossRate = Math.min(1, Math.max(0, toFiniteNumber(plan.crossover_rate, 0.8)));
  const elitism = Math.max(0, Math.round(toFiniteNumber(plan.elitism_count, 2)));
  const tournamentK = Math.max(2, Math.round(toFiniteNumber(plan.tournament_k, 3)));
  const bestGNs = Math.min(60, Math.max(10, Math.round(toFiniteNumber(plan.g_ns, 30))));
  const bestGEw = Math.min(60, Math.max(10, Math.round(toFiniteNumber(plan.g_ew, 30))));

  const [insertRes] = await conn.query(
    `INSERT INTO ga_runs (
      code, experiment_id, scenario, population_size, generations,
      mutation_rate, crossover_rate, elitism_count, tournament_k,
      best_g_ns, best_g_ew, best_fitness, best_plan_json,
      plan_path, history_json_path, fitness_history_json,
      is_pretrained_artifact, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'COMPLETED')`,
    [
      code,
      experimentId ?? null,
      scenario,
      pop,
      gens,
      mutRate,
      crossRate,
      elitism,
      tournamentK,
      bestGNs,
      bestGEw,
      toNullableNumber(plan.fitness),
      JSON.stringify(plan),
      planRel,
      historyRel,
      JSON.stringify(history.history || []),
    ]
  );

  if (experimentId !== null && experimentId !== undefined) {
    await conn.query(
      `UPDATE experiments
       SET controller_artifact = ?, status = 'COMPLETED',
           completed_at = CURRENT_TIMESTAMP, error_message = NULL
       WHERE id = ?`,
      [planRel, experimentId]
    );
    await conn.query(
      `INSERT INTO experiment_logs (experiment_id, level, message)
       VALUES (?, 'DONE', ?)`,
      [
        experimentId,
        `GA optimization job ${jobId} completed (${code}: g_ns=${bestGNs}s, g_ew=${bestGEw}s).`,
      ]
    );
  }

  return { gaRunId: Number(insertRes.insertId), code, duplicate: false };
}

async function persistRlTraining(conn, { jobId, experimentId, cmd, parsedOutput, projectRoot }) {
  const policy = parsedOutput?.policy || {};
  const history = parsedOutput?.history || {};
  const meta = policy.metadata || {};
  const modelRel = toRelativePosix(cmd.policyJsonPath, projectRoot);
  const historyRel = toRelativePosix(cmd.resultJsonPath, projectRoot);

  const [existing] = await conn.query('SELECT id FROM rl_models WHERE model_path = ? LIMIT 1', [
    modelRel,
  ]);
  if (existing.length > 0) {
    return { rlModelId: Number(existing[0].id), duplicate: true };
  }

  const code = `POL-${String(jobId).replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const scenario = meta.scenario || history.scenario || 'balanced';
  const episodes = Math.max(
    1,
    Math.round(toFiniteNumber(meta.episodes ?? history.history?.length, 1))
  );
  const numStates =
    meta.num_states !== undefined && meta.num_states !== null
      ? Math.max(0, Math.round(toFiniteNumber(meta.num_states, 0)))
      : policy.q_table && typeof policy.q_table === 'object'
        ? Object.keys(policy.q_table).length
        : 0;

  const [insertRes] = await conn.query(
    `INSERT INTO rl_models (
      code, experiment_id, policy_name, algorithm, scenario,
      model_path, history_json_path, episodes, best_episode, best_reward,
      num_states, training_parameters_json, training_history_json,
      is_pretrained_artifact, status
    ) VALUES (?, ?, ?, 'tabular_q_learning', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'READY')`,
    [
      code,
      experimentId ?? null,
      `RL Tabular Q-Learning (${scenario})`,
      scenario,
      modelRel,
      historyRel,
      episodes,
      meta.best_episode !== undefined && meta.best_episode !== null
        ? Math.max(0, Math.round(toFiniteNumber(meta.best_episode, 0)))
        : null,
      toNullableNumber(meta.best_reward),
      numStates,
      JSON.stringify({
        agent_config: policy.agent_config || {},
        state_encoder: policy.state_encoder || {},
        metadata: meta,
      }),
      JSON.stringify(history.history || []),
    ]
  );

  if (experimentId !== null && experimentId !== undefined) {
    await conn.query(
      `UPDATE experiments
       SET controller_artifact = ?, status = 'COMPLETED',
           completed_at = CURRENT_TIMESTAMP, error_message = NULL
       WHERE id = ?`,
      [modelRel, experimentId]
    );
    await conn.query(
      `INSERT INTO experiment_logs (experiment_id, level, message)
       VALUES (?, 'DONE', ?)`,
      [
        experimentId,
        `RL training job ${jobId} completed (${code}: ${episodes} episodes, ${numStates} states).`,
      ]
    );
  }

  return { rlModelId: Number(insertRes.insertId), code, duplicate: false };
}

export async function syncJobCompleted({
  jobId,
  jobType,
  experimentId = null,
  videoId = null,
  cmd,
  parsedOutput,
  projectRoot = PATHS.projectRoot,
}) {
  return withTransaction(async (conn) => {
    const [res] = await conn.query(
      `UPDATE background_jobs
       SET status = 'COMPLETED', progress_pct = 100, result_json_path = ?, exit_code = 0,
           error_message = NULL, completed_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status IN ('QUEUED', 'RUNNING')`,
      [cmd.resultJsonPath, jobId]
    );

    if (res.affectedRows === 0) {
      return { synced: false, skipped: true };
    }

    let domainResult = null;
    if (jobType === 'video_analysis') {
      domainResult = await persistVideoAnalysis(conn, { videoId, cmd, parsedOutput, projectRoot });
    } else if (jobType === 'simulation') {
      domainResult = await persistSimulationMetrics(conn, { jobId, experimentId, parsedOutput });
    } else if (jobType === 'ga_optimization') {
      domainResult = await persistGaOptimization(conn, {
        jobId,
        experimentId,
        cmd,
        parsedOutput,
        projectRoot,
      });
    } else if (jobType === 'rl_training') {
      domainResult = await persistRlTraining(conn, {
        jobId,
        experimentId,
        cmd,
        parsedOutput,
        projectRoot,
      });
    }

    return { synced: true, skipped: false, domainResult };
  });
}

export async function syncJobTerminalError({
  jobId,
  targetStatus = 'FAILED',
  exitCode = null,
  errorMessage = 'Execution failed',
  experimentId = null,
  videoId = null,
}) {
  const safeStatus = targetStatus === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
  const safeMsg = String(errorMessage || 'Execution failed').slice(0, 2000);

  return withTransaction(async (conn) => {
    const [res] = await conn.query(
      `UPDATE background_jobs
       SET status = ?, exit_code = ?, error_message = ?, completed_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status IN ('QUEUED', 'RUNNING')`,
      [safeStatus, exitCode, safeMsg, jobId]
    );

    if (res.affectedRows === 0) {
      return { synced: false, skipped: true };
    }

    if (videoId !== null && videoId !== undefined) {
      await conn.query(
        `UPDATE videos
         SET status = ?, error_message = ?
         WHERE id = ?`,
        [safeStatus, safeMsg, videoId]
      );
    }

    if (experimentId !== null && experimentId !== undefined) {
      await conn.query(
        `UPDATE experiments
         SET status = ?, error_message = ?, completed_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [safeStatus, safeMsg, experimentId]
      );
      await conn.query(
        `INSERT INTO experiment_logs (experiment_id, level, message)
         VALUES (?, ?, ?)`,
        [
          experimentId,
          safeStatus === 'CANCELLED' ? 'WARN' : 'ERROR',
          `Job ${jobId} ${safeStatus.toLowerCase()}: ${safeMsg}`,
        ]
      );
    }

    return { synced: true, skipped: false };
  });
}
