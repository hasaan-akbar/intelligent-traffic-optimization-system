import { getPool } from '../../config/database.js';

function rangeToHours(range) {
  if (range === '1h') return 1;
  if (range === '24h') return 24;
  if (range === '7d') return 24 * 7;
  if (range === '30d') return 24 * 30;
  return null;
}

export async function getEntityCounts({ userId = null, includeUserCount = false }) {
  const pool = getPool();
  const userFilter = userId !== null ? 'WHERE user_id = ?' : '';
  const userParams = userId !== null ? [userId] : [];
  const videoFilter = userId !== null ? 'WHERE (user_id = ? OR is_sample = 1)' : '';

  const [
    [[usersRow]],
    [[videosRow]],
    [[analysesRow]],
    [[intersectionsRow]],
    [[experimentsRow]],
    [[gaRow]],
    [[rlRow]],
    [[metricsRow]],
    [jobStatusRows],
  ] = await Promise.all([
    includeUserCount
      ? pool.query('SELECT COUNT(*) AS total FROM users')
      : Promise.resolve([[{ total: null }]]),
    pool.query(`SELECT COUNT(*) AS total, SUM(status = 'COMPLETED') AS completed FROM videos ${videoFilter}`, userParams),
    userId !== null
      ? pool.query(
          'SELECT COUNT(*) AS total FROM video_analyses va JOIN videos v ON v.id = va.video_id WHERE (v.user_id = ? OR v.is_sample = 1)',
          [userId]
        )
      : pool.query('SELECT COUNT(*) AS total FROM video_analyses'),
    pool.query("SELECT COUNT(*) AS total, SUM(status = 'Active') AS active_count FROM intersections"),
    pool.query(
      `SELECT COUNT(*) AS total,
              SUM(status = 'RUNNING') AS running_count,
              SUM(status = 'COMPLETED') AS completed_count,
              SUM(status = 'FAILED') AS failed_count
       FROM experiments ${userFilter}`,
      userParams
    ),
    userId !== null
      ? pool.query(
          `SELECT COUNT(*) AS total FROM ga_runs g
           LEFT JOIN experiments e ON e.id = g.experiment_id
           WHERE g.is_pretrained_artifact = 1 OR e.user_id = ?`,
          [userId]
        )
      : pool.query('SELECT COUNT(*) AS total FROM ga_runs'),
    userId !== null
      ? pool.query(
          `SELECT COUNT(*) AS total FROM rl_models r
           LEFT JOIN experiments e ON e.id = r.experiment_id
           WHERE r.is_pretrained_artifact = 1 OR e.user_id = ?`,
          [userId]
        )
      : pool.query('SELECT COUNT(*) AS total FROM rl_models'),
    userId !== null
      ? pool.query(
          'SELECT COUNT(*) AS total, AVG(sm.avg_waiting_time) AS avg_wait, AVG(sm.completion_rate) AS avg_completion FROM simulation_metrics sm JOIN experiments e ON e.id = sm.experiment_id WHERE e.user_id = ?',
          [userId]
        )
      : pool.query(
          'SELECT COUNT(*) AS total, AVG(avg_waiting_time) AS avg_wait, AVG(completion_rate) AS avg_completion FROM simulation_metrics'
        ),
    pool.query(
      `SELECT status, COUNT(*) AS count FROM background_jobs ${userFilter} GROUP BY status`,
      userParams
    ),
  ]);

  const jobStats = { QUEUED: 0, RUNNING: 0, COMPLETED: 0, FAILED: 0, CANCELLED: 0 };
  for (const row of jobStatusRows) {
    jobStats[row.status] = Number(row.count);
  }

  return {
    total_users: includeUserCount ? Number(usersRow.total) : null,
    total_videos: Number(videosRow.total || 0),
    processed_videos: Number(videosRow.completed || 0),
    total_video_analyses: Number(analysesRow.total || 0),
    total_intersections: Number(intersectionsRow.total || 0),
    active_intersections: Number(intersectionsRow.active_count || 0),
    total_experiments: Number(experimentsRow.total || 0),
    active_simulations: Number(experimentsRow.running_count || 0),
    completed_simulations: Number(experimentsRow.completed_count || 0),
    failed_experiments: Number(experimentsRow.failed_count || 0),
    total_ga_runs: Number(gaRow.total || 0),
    total_rl_models: Number(rlRow.total || 0),
    total_simulation_records: Number(metricsRow.total || 0),
    avg_waiting_time: metricsRow.avg_wait !== null ? Number(Number(metricsRow.avg_wait).toFixed(3)) : null,
    avg_completion_rate:
      metricsRow.avg_completion !== null ? Number(Number(metricsRow.avg_completion).toFixed(4)) : null,
    background_jobs: jobStats,
  };
}

export async function getControllerBenchmarks({ userId = null, range = 'all' }) {
  const hours = rangeToHours(range);
  const where = ["e.status = 'COMPLETED'"];
  const params = [];

  if (userId !== null) {
    where.push('e.user_id = ?');
    params.push(userId);
  }
  if (hours !== null) {
    where.push('e.created_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)');
    params.push(hours);
  }

  const [rows] = await getPool().query(
    `SELECT e.controller_type,
            COUNT(DISTINCT e.id) AS experiment_count,
            AVG(sm.avg_waiting_time) AS avg_waiting_time,
            AVG(sm.avg_queue_length) AS avg_queue_length,
            AVG(sm.throughput) AS avg_throughput,
            AVG(sm.total_delay) AS avg_total_delay
     FROM experiments e
     JOIN simulation_metrics sm ON sm.experiment_id = e.id
     WHERE ${where.join(' AND ')}
     GROUP BY e.controller_type
     ORDER BY avg_waiting_time ASC`,
    params
  );

  return rows.map((r) => ({
    controller_type: r.controller_type,
    experiment_count: Number(r.experiment_count),
    avg_waiting_time: Number(Number(r.avg_waiting_time).toFixed(3)),
    avg_queue_length: Number(Number(r.avg_queue_length).toFixed(3)),
    avg_throughput: Math.round(Number(r.avg_throughput)),
    avg_total_delay: Number(Number(r.avg_total_delay).toFixed(2)),
  }));
}

export async function getRecentExperiments({ userId = null, limit = 5 }) {
  const where = userId !== null ? 'WHERE e.user_id = ?' : '';
  const params = userId !== null ? [userId, limit] : [limit];

  const [rows] = await getPool().query(
    `SELECT e.id, e.code, e.name, e.controller_type, e.scenario, e.seed, e.status,
            e.created_at, i.code AS intersection_code, i.name AS intersection_name
     FROM experiments e
     JOIN intersections i ON i.id = e.intersection_id
     ${where}
     ORDER BY e.created_at DESC
     LIMIT ?`,
    params
  );

  return rows.map((r) => ({
    id: Number(r.id),
    code: r.code,
    name: r.name,
    controller_type: r.controller_type,
    scenario: r.scenario,
    seed: Number(r.seed),
    status: r.status,
    intersection_code: r.intersection_code,
    intersection_name: r.intersection_name,
    created_at: r.created_at,
  }));
}

export async function getLatestOptimizationResults({ userId = null, limit = 5 }) {
  const pool = getPool();
  const [gaRows, rlRows] = await Promise.all([
    userId !== null
      ? pool.query(
          `SELECT g.id, g.code, g.scenario, g.best_g_ns, g.best_g_ew, g.best_fitness,
                  g.status, g.is_pretrained_artifact, g.created_at
           FROM ga_runs g
           LEFT JOIN experiments e ON e.id = g.experiment_id
           WHERE g.is_pretrained_artifact = 1 OR e.user_id = ?
           ORDER BY g.created_at DESC LIMIT ?`,
          [userId, limit]
        )
      : pool.query(
          `SELECT id, code, scenario, best_g_ns, best_g_ew, best_fitness,
                  status, is_pretrained_artifact, created_at
           FROM ga_runs ORDER BY created_at DESC LIMIT ?`,
          [limit]
        ),
    userId !== null
      ? pool.query(
          `SELECT r.id, r.code, r.policy_name, r.scenario, r.episodes, r.best_reward,
                  r.status, r.is_pretrained_artifact, r.created_at
           FROM rl_models r
           LEFT JOIN experiments e ON e.id = r.experiment_id
           WHERE r.is_pretrained_artifact = 1 OR e.user_id = ?
           ORDER BY r.created_at DESC LIMIT ?`,
          [userId, limit]
        )
      : pool.query(
          `SELECT id, code, policy_name, scenario, episodes, best_reward,
                  status, is_pretrained_artifact, created_at
           FROM rl_models ORDER BY created_at DESC LIMIT ?`,
          [limit]
        ),
  ]);

  return {
    latest_ga_runs: gaRows[0].map((r) => ({
      id: Number(r.id),
      code: r.code,
      scenario: r.scenario,
      best_g_ns: r.best_g_ns !== null ? Number(r.best_g_ns) : null,
      best_g_ew: r.best_g_ew !== null ? Number(r.best_g_ew) : null,
      best_fitness: r.best_fitness !== null ? Number(r.best_fitness) : null,
      status: r.status,
      is_pretrained_artifact: Boolean(r.is_pretrained_artifact),
      created_at: r.created_at,
    })),
    latest_rl_models: rlRows[0].map((r) => ({
      id: Number(r.id),
      code: r.code,
      policy_name: r.policy_name,
      scenario: r.scenario,
      episodes: Number(r.episodes),
      best_reward: r.best_reward !== null ? Number(r.best_reward) : null,
      status: r.status,
      is_pretrained_artifact: Boolean(r.is_pretrained_artifact),
      created_at: r.created_at,
    })),
  };
}

export async function getRecentActivity({ userId = null, limit = 10 }) {
  const where = userId !== null ? 'WHERE bj.user_id = ?' : '';
  const params = userId !== null ? [userId, limit] : [limit];

  const [jobRows] = await getPool().query(
    `SELECT bj.id, bj.job_type, bj.status, bj.command_summary, bj.created_at, bj.completed_at
     FROM background_jobs bj
     ${where}
     ORDER BY bj.created_at DESC
     LIMIT ?`,
    params
  );

  return jobRows.map((j) => ({
    id: j.id,
    type: j.job_type,
    status: j.status,
    summary: j.command_summary,
    timestamp: j.completed_at || j.created_at,
  }));
}
