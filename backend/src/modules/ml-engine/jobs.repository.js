import { getPool, withTransaction } from '../../config/database.js';

function normalizeJobRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: Number(row.user_id),
    job_type: row.job_type,
    experiment_id: row.experiment_id !== null ? Number(row.experiment_id) : null,
    video_id: row.video_id !== null ? Number(row.video_id) : null,
    status: row.status,
    progress_pct: Number(row.progress_pct),
    pid: row.pid !== null ? Number(row.pid) : null,
    output_dir: row.output_dir,
    command_summary: row.command_summary,
    result_json_path: row.result_json_path,
    exit_code: row.exit_code !== null ? Number(row.exit_code) : null,
    error_message: row.error_message,
    started_at: row.started_at,
    completed_at: row.completed_at,
    created_at: row.created_at,
  };
}

export async function createJob({
  id,
  userId,
  jobType,
  experimentId = null,
  videoId = null,
  outputDir,
  commandSummary,
}) {
  await getPool().query(
    `INSERT INTO background_jobs (
      id, user_id, job_type, experiment_id, video_id, status, progress_pct, output_dir, command_summary
    ) VALUES (?, ?, ?, ?, ?, 'QUEUED', 0, ?, ?)`,
    [id, userId, jobType, experimentId, videoId, outputDir, commandSummary]
  );
  return findJobById(id);
}

export async function findJobById(id) {
  const [rows] = await getPool().query('SELECT * FROM background_jobs WHERE id = ? LIMIT 1', [id]);
  return normalizeJobRow(rows[0]);
}

export async function hasActiveJobForTarget({ experimentId = null, videoId = null }) {
  if (experimentId !== null) {
    const [rows] = await getPool().query(
      "SELECT id FROM background_jobs WHERE experiment_id = ? AND status IN ('QUEUED', 'RUNNING') LIMIT 1",
      [experimentId]
    );
    return rows.length > 0;
  }
  if (videoId !== null) {
    const [rows] = await getPool().query(
      "SELECT id FROM background_jobs WHERE video_id = ? AND status IN ('QUEUED', 'RUNNING') LIMIT 1",
      [videoId]
    );
    return rows.length > 0;
  }
  return false;
}

export async function markJobRunning(id, pid = null) {
  await getPool().query(
    `UPDATE background_jobs
     SET status = 'RUNNING', progress_pct = 10, pid = ?, started_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status = 'QUEUED'`,
    [pid, id]
  );
}

export async function markJobCompleted(id, { resultJsonPath, exitCode = 0 }) {
  const [res] = await getPool().query(
    `UPDATE background_jobs
     SET status = 'COMPLETED', progress_pct = 100, result_json_path = ?, exit_code = ?,
         error_message = NULL, completed_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status IN ('QUEUED', 'RUNNING')`,
    [resultJsonPath, exitCode, id]
  );
  return res.affectedRows || 0;
}

export async function markJobFailed(id, { exitCode = null, errorMessage }) {
  const [res] = await getPool().query(
    `UPDATE background_jobs
     SET status = 'FAILED', exit_code = ?, error_message = ?, completed_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status IN ('QUEUED', 'RUNNING')`,
    [exitCode, String(errorMessage || 'Execution failed').slice(0, 2000), id]
  );
  return res.affectedRows || 0;
}

export async function markJobCancelled(id, reason = 'Cancelled by user') {
  const [res] = await getPool().query(
    `UPDATE background_jobs
     SET status = 'CANCELLED', error_message = ?, completed_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status IN ('QUEUED', 'RUNNING')`,
    [reason, id]
  );
  return res.affectedRows || 0;
}

export async function recoverStaleJobs() {
  const staleMsg = 'Job interrupted by server restart. Please retry.';
  return withTransaction(async (conn) => {
    const [staleJobs] = await conn.query(
      "SELECT id, experiment_id, video_id FROM background_jobs WHERE status IN ('QUEUED', 'RUNNING')"
    );
    if (staleJobs.length === 0) return 0;

    const [result] = await conn.query(
      `UPDATE background_jobs
       SET status = 'FAILED',
           error_message = ?,
           completed_at = CURRENT_TIMESTAMP
       WHERE status IN ('QUEUED', 'RUNNING')`,
      [staleMsg]
    );

    const expIds = [...new Set(staleJobs.map((j) => j.experiment_id).filter((id) => id !== null))];
    const videoIds = [...new Set(staleJobs.map((j) => j.video_id).filter((id) => id !== null))];

    if (expIds.length > 0) {
      await conn.query(
        `UPDATE experiments
         SET status = 'FAILED', error_message = ?, completed_at = CURRENT_TIMESTAMP
         WHERE id IN (?) AND status = 'RUNNING'`,
        [staleMsg, expIds]
      );
      for (const expId of expIds) {
        await conn.query(
          "INSERT INTO experiment_logs (experiment_id, level, message) VALUES (?, 'ERROR', ?)",
          [expId, staleMsg]
        );
      }
    }

    if (videoIds.length > 0) {
      await conn.query(
        `UPDATE videos
         SET status = 'FAILED', error_message = ?
         WHERE id IN (?) AND status = 'PROCESSING'`,
        [staleMsg, videoIds]
      );
    }

    return result.affectedRows || 0;
  });
}

export async function listJobs({ userId = null, status = null, jobType = null, limit = 20, offset = 0 }) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('user_id = ?');
    params.push(userId);
  }
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (jobType) {
    where.push('job_type = ?');
    params.push(jobType);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const [[countRow]] = await getPool().query(
    `SELECT COUNT(*) AS total FROM background_jobs ${whereClause}`,
    params
  );
  const [rows] = await getPool().query(
    `SELECT * FROM background_jobs ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(normalizeJobRow),
    total: Number(countRow.total),
  };
}
