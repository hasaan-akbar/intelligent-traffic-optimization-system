import { getPool, withTransaction } from '../../config/database.js';

const SORT_MAP = {
  created_at: 'e.created_at',
  code: 'e.code',
  name: 'e.name',
  status: 'e.status',
};

function parseJson(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export function normalizeExperimentRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    code: row.code,
    user_id: Number(row.user_id),
    intersection_id: Number(row.intersection_id),
    intersection_code: row.intersection_code ?? undefined,
    intersection_name: row.intersection_name ?? undefined,
    name: row.name,
    description: row.description,
    controller_type: row.controller_type,
    scenario: row.scenario,
    sumo_cfg: row.sumo_cfg,
    seed: Number(row.seed),
    seeds: parseJson(row.seeds_json, null),
    simulation_duration: Number(row.simulation_duration),
    controller_params: parseJson(row.controller_params_json, {}),
    controller_artifact: row.controller_artifact,
    status: row.status,
    error_message: row.error_message,
    started_at: row.started_at,
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function findByIdOrCode(idOrCode) {
  const isNumeric = /^\d+$/.test(String(idOrCode));
  const [rows] = await getPool().query(
    `SELECT e.*, i.code AS intersection_code, i.name AS intersection_name
     FROM experiments e
     JOIN intersections i ON i.id = e.intersection_id
     WHERE ${isNumeric ? 'e.id = ?' : 'e.code = ?'}
     LIMIT 1`,
    [isNumeric ? Number(idOrCode) : String(idOrCode)]
  );
  return normalizeExperimentRow(rows[0]);
}

export async function listExperiments({
  userId = null,
  limit,
  offset,
  sortBy,
  sortDir,
  search,
  controllerType,
  scenario,
  status,
  intersectionId,
}) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('e.user_id = ?');
    params.push(userId);
  }
  if (search) {
    where.push('(e.code LIKE ? OR e.name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }
  if (controllerType) {
    where.push('e.controller_type = ?');
    params.push(controllerType);
  }
  if (scenario) {
    where.push('e.scenario = ?');
    params.push(scenario);
  }
  if (status) {
    where.push('e.status = ?');
    params.push(status);
  }
  if (intersectionId) {
    where.push('e.intersection_id = ?');
    params.push(intersectionId);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const summaryWhere = userId !== null ? 'WHERE user_id = ?' : '';
  const summaryParams = userId !== null ? [userId] : [];
  const sortCol = SORT_MAP[sortBy] || 'e.created_at';
  const dir = sortDir === 'asc' ? 'ASC' : 'DESC';

  const pool = getPool();
  const [[[countRow]], [[summaryRow]], [rows]] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM experiments e ${whereClause}`, params),
    pool.query(
      `SELECT COUNT(*) AS total,
              SUM(status = 'RUNNING') AS running,
              SUM(status = 'COMPLETED') AS completed,
              SUM(status = 'FAILED') AS failed,
              SUM(status = 'PENDING') AS pending
       FROM experiments ${summaryWhere}`,
      summaryParams
    ),
    pool.query(
      `SELECT e.*, i.code AS intersection_code, i.name AS intersection_name
       FROM experiments e
       JOIN intersections i ON i.id = e.intersection_id
       ${whereClause}
       ORDER BY ${sortCol} ${dir}, e.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  return {
    items: rows.map(normalizeExperimentRow),
    total: Number(countRow.total),
    summary: {
      total: Number(summaryRow.total || 0),
      running: Number(summaryRow.running || 0),
      completed: Number(summaryRow.completed || 0),
      failed: Number(summaryRow.failed || 0),
      pending: Number(summaryRow.pending || 0),
    },
  };
}

export async function createExperiment(data) {
  const newId = await withTransaction(async (conn) => {
    const [res] = await conn.query(
      `INSERT INTO experiments (
        code, user_id, intersection_id, name, description, controller_type,
        scenario, sumo_cfg, seed, seeds_json, simulation_duration,
        controller_params_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        data.code,
        data.user_id,
        data.intersection_id,
        data.name,
        data.description ?? null,
        data.controller_type,
        data.scenario,
        data.sumo_cfg,
        data.seed,
        data.seeds ? JSON.stringify(data.seeds) : null,
        data.simulation_duration,
        JSON.stringify(data.controller_params || {}),
      ]
    );
    await conn.query(
      "INSERT INTO experiment_logs (experiment_id, level, message) VALUES (?, 'INFO', ?)",
      [
        res.insertId,
        `Experiment ${data.code} created (controller=${data.controller_type}, scenario=${data.scenario}, seed=${data.seed})`,
      ]
    );
    return res.insertId;
  });

  return findByIdOrCode(newId);
}

export async function updateExperiment(id, patch) {
  await withTransaction(async (conn) => {
    const fields = [];
    const params = [];

    const scalarCols = [
      'name',
      'description',
      'intersection_id',
      'controller_type',
      'scenario',
      'sumo_cfg',
      'seed',
      'simulation_duration',
    ];
    for (const col of scalarCols) {
      if (patch[col] !== undefined) {
        fields.push(`${col} = ?`);
        params.push(patch[col]);
      }
    }
    if (patch.seeds !== undefined) {
      fields.push('seeds_json = ?');
      params.push(JSON.stringify(patch.seeds));
    }
    if (patch.controller_params !== undefined) {
      fields.push('controller_params_json = ?');
      params.push(JSON.stringify(patch.controller_params));
    }

    if (fields.length > 0) {
      params.push(id);
      await conn.query(`UPDATE experiments SET ${fields.join(', ')} WHERE id = ?`, params);
      await conn.query(
        "INSERT INTO experiment_logs (experiment_id, level, message) VALUES (?, 'INFO', ?)",
        [id, 'Updated experiment configuration while editable (PENDING/FAILED)']
      );
    }
  });

  return findByIdOrCode(id);
}

export async function deleteExperiment(id) {
  await getPool().query('DELETE FROM experiments WHERE id = ?', [id]);
}

export async function getExperimentJobs(experimentId) {
  const [rows] = await getPool().query(
    `SELECT id, job_type, status, progress_pct, command_summary, exit_code,
            error_message, started_at, completed_at, created_at
     FROM background_jobs WHERE experiment_id = ? ORDER BY created_at DESC`,
    [experimentId]
  );
  return rows;
}

export async function getExperimentMetrics(experimentId) {
  const [rows] = await getPool().query(
    'SELECT * FROM simulation_metrics WHERE experiment_id = ? ORDER BY seed ASC',
    [experimentId]
  );
  return rows.map((r) => ({
    id: Number(r.id),
    experiment_id: Number(r.experiment_id),
    seed: Number(r.seed),
    avg_waiting_time: Number(r.avg_waiting_time),
    avg_queue_length: Number(r.avg_queue_length),
    total_delay: Number(r.total_delay),
    throughput: Number(r.throughput),
    max_waiting_time: Number(r.max_waiting_time),
    completion_rate: Number(r.completion_rate),
    avg_travel_time: r.avg_travel_time !== null ? Number(r.avg_travel_time) : null,
    avg_speed_ms: r.avg_speed !== null ? Number(r.avg_speed) : null,
    avg_speed_kmh: r.avg_speed !== null ? Number((Number(r.avg_speed) * 3.6).toFixed(2)) : null,
    vehicles_departed: r.vehicles_departed !== null ? Number(r.vehicles_departed) : null,
    vehicles_completed: r.vehicles_completed !== null ? Number(r.vehicles_completed) : null,
    wall_time_s: r.wall_time_s !== null ? Number(r.wall_time_s) : null,
    created_at: r.created_at,
  }));
}

export async function getExperimentResultsBundle(experimentId) {
  const pool = getPool();
  const [metrics, [gaRows], [rlRows], [logRows]] = await Promise.all([
    getExperimentMetrics(experimentId),
    pool.query('SELECT * FROM ga_runs WHERE experiment_id = ? ORDER BY created_at DESC', [
      experimentId,
    ]),
    pool.query('SELECT * FROM rl_models WHERE experiment_id = ? ORDER BY created_at DESC', [
      experimentId,
    ]),
    pool.query(
      'SELECT id, level, message, logged_at FROM experiment_logs WHERE experiment_id = ? ORDER BY logged_at ASC, id ASC',
      [experimentId]
    ),
  ]);

  return {
    metrics,
    ga_runs: gaRows,
    rl_models: rlRows,
    logs: logRows,
  };
}

export async function findCompletedForComparison({ ids = null, intersectionId = null, scenario = null, userId = null }) {
  const where = [];
  const params = [];

  if (Array.isArray(ids) && ids.length > 0) {
    where.push('e.id IN (?)');
    params.push(ids);
  } else {
    where.push("e.status = 'COMPLETED'");
    if (intersectionId) {
      where.push('e.intersection_id = ?');
      params.push(intersectionId);
    }
    if (scenario) {
      where.push('e.scenario = ?');
      params.push(scenario);
    }
  }

  if (userId !== null) {
    where.push('e.user_id = ?');
    params.push(userId);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await getPool().query(
    `SELECT e.*, i.code AS intersection_code, i.name AS intersection_name
     FROM experiments e
     JOIN intersections i ON i.id = e.intersection_id
     ${whereClause}
     ORDER BY e.created_at DESC`,
    params
  );

  return rows.map(normalizeExperimentRow);
}
