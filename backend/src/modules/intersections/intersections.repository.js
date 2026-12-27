import { getPool } from '../../config/database.js';

const SORT_MAP = {
  code: 'code',
  name: 'name',
  status: 'status',
  updated_at: 'updated_at',
  created_at: 'created_at',
};

function parseJsonField(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function normalizeRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    description: row.description,
    network_config_path: row.network_config_path,
    net_file: row.net_file,
    tls_id: row.tls_id,
    approaches_count: Number(row.approaches_count),
    controller_type: row.controller_type,
    status: row.status,
    density: row.density,
    speed_limit: row.speed_limit,
    is_project_sumo: Boolean(row.is_project_sumo),
    phase_config: parseJsonField(row.phase_config_json, {}),
    approaches_config: parseJsonField(row.approaches_config_json, []),
    created_by: row.created_by !== null ? Number(row.created_by) : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function findByIdOrCode(idOrCode) {
  const isNumeric = /^\d+$/.test(String(idOrCode));
  const [rows] = await getPool().query(
    isNumeric
      ? 'SELECT * FROM intersections WHERE id = ? LIMIT 1'
      : 'SELECT * FROM intersections WHERE code = ? LIMIT 1',
    [isNumeric ? Number(idOrCode) : String(idOrCode)]
  );
  return normalizeRow(rows[0]);
}

export async function listIntersections({ limit, offset, sortBy, sortDir, search, status, density }) {
  const where = [];
  const params = [];

  if (search) {
    where.push('(code LIKE ? OR name LIKE ? OR net_file LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (density) {
    where.push('density = ?');
    params.push(density);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const sortCol = SORT_MAP[sortBy] || 'created_at';
  const dir = sortDir === 'asc' ? 'ASC' : 'DESC';

  const pool = getPool();
  const [[[countRow]], [[summaryRow]], [rows]] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM intersections ${whereClause}`, params),
    pool.query(
      `SELECT COUNT(*) AS total,
              SUM(status = 'Active') AS active,
              SUM(status = 'Congested') AS congested,
              SUM(status = 'Inactive') AS inactive,
              SUM(is_project_sumo = 1) AS project_sumo_count
       FROM intersections`
    ),
    pool.query(
      `SELECT * FROM intersections ${whereClause} ORDER BY ${sortCol} ${dir}, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  return {
    items: rows.map(normalizeRow),
    total: Number(countRow.total),
    summary: {
      total: Number(summaryRow.total || 0),
      active: Number(summaryRow.active || 0),
      congested: Number(summaryRow.congested || 0),
      inactive: Number(summaryRow.inactive || 0),
      project_sumo_count: Number(summaryRow.project_sumo_count || 0),
    },
  };
}

export async function createIntersection(data) {
  const [res] = await getPool().query(
    `INSERT INTO intersections (
      code, name, description, network_config_path, net_file, tls_id,
      approaches_count, controller_type, status, density, speed_limit,
      is_project_sumo, phase_config_json, approaches_config_json, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      data.code,
      data.name,
      data.description ?? null,
      data.network_config_path,
      data.net_file,
      data.tls_id,
      data.approaches_count,
      data.controller_type ?? null,
      data.status,
      data.density,
      data.speed_limit,
      JSON.stringify(data.phase_config),
      JSON.stringify(data.approaches_config),
      data.created_by,
    ]
  );
  return findByIdOrCode(res.insertId);
}

export async function updateIntersection(id, patch) {
  const fields = [];
  const params = [];

  const scalarCols = [
    'name',
    'description',
    'network_config_path',
    'net_file',
    'tls_id',
    'controller_type',
    'status',
    'density',
    'speed_limit',
  ];
  for (const col of scalarCols) {
    if (patch[col] !== undefined) {
      fields.push(`${col} = ?`);
      params.push(patch[col]);
    }
  }
  if (patch.phase_config !== undefined) {
    fields.push('phase_config_json = ?');
    params.push(JSON.stringify(patch.phase_config));
  }
  if (patch.approaches_config !== undefined) {
    fields.push('approaches_config_json = ?');
    params.push(JSON.stringify(patch.approaches_config));
  }

  if (fields.length === 0) return findByIdOrCode(id);
  params.push(id);
  await getPool().query(`UPDATE intersections SET ${fields.join(', ')} WHERE id = ?`, params);
  return findByIdOrCode(id);
}

export async function deleteIntersection(id) {
  await getPool().query('DELETE FROM intersections WHERE id = ?', [id]);
}

export async function getIntersectionExperiments(intersectionId, { userId = null, limit = 20, offset = 0 }) {
  const where = ['intersection_id = ?'];
  const params = [intersectionId];
  if (userId !== null) {
    where.push('user_id = ?');
    params.push(userId);
  }
  const whereClause = `WHERE ${where.join(' AND ')}`;
  const pool = getPool();
  const [[[countRow]], [rows]] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM experiments ${whereClause}`, params),
    pool.query(
      `SELECT id, code, name, controller_type, scenario, seed, simulation_duration, status, created_at
       FROM experiments ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);
  return { items: rows, total: Number(countRow.total) };
}

export async function getIntersectionMetrics(intersectionId, { userId = null }) {
  const where = ['e.intersection_id = ?'];
  const params = [intersectionId];
  if (userId !== null) {
    where.push('e.user_id = ?');
    params.push(userId);
  }
  const [rows] = await getPool().query(
    `SELECT e.id AS experiment_id, e.code AS experiment_code, e.controller_type, e.scenario,
            sm.seed, sm.avg_waiting_time, sm.avg_queue_length, sm.total_delay,
            sm.throughput, sm.max_waiting_time, sm.completion_rate, sm.avg_travel_time, sm.avg_speed
     FROM simulation_metrics sm
     JOIN experiments e ON e.id = sm.experiment_id
     WHERE ${where.join(' AND ')}
     ORDER BY sm.created_at DESC
     LIMIT 100`,
    params
  );
  return rows;
}
