import { getPool } from '../../config/database.js';

function parseJson(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export function normalizeGaRow(row) {
  if (!row) return null;
  const gNs = row.best_g_ns !== null ? Number(row.best_g_ns) : null;
  const gEw = row.best_g_ew !== null ? Number(row.best_g_ew) : null;
  return {
    id: Number(row.id),
    code: row.code,
    experiment_id: row.experiment_id !== null ? Number(row.experiment_id) : null,
    owner_user_id: row.owner_user_id !== null && row.owner_user_id !== undefined ? Number(row.owner_user_id) : null,
    scenario: row.scenario,
    population_size: Number(row.population_size),
    generations: Number(row.generations),
    mutation_rate: Number(row.mutation_rate),
    crossover_rate: Number(row.crossover_rate),
    elitism_count: Number(row.elitism_count),
    tournament_k: Number(row.tournament_k),
    best_plan:
      gNs !== null && gEw !== null
        ? { g_ns: gNs, g_ew: gEw, yellow: 3, all_red: 0, total_cycle: gNs + gEw + 6 }
        : null,
    best_fitness: row.best_fitness !== null ? Number(row.best_fitness) : null,
    plan_path: row.plan_path,
    history_json_path: row.history_json_path,
    fitness_history: parseJson(row.fitness_history_json, null),
    is_pretrained_artifact: Boolean(row.is_pretrained_artifact),
    status: row.status,
    created_at: row.created_at,
  };
}

export function normalizeRlRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    code: row.code,
    experiment_id: row.experiment_id !== null ? Number(row.experiment_id) : null,
    owner_user_id: row.owner_user_id !== null && row.owner_user_id !== undefined ? Number(row.owner_user_id) : null,
    policy_name: row.policy_name,
    algorithm: row.algorithm,
    scenario: row.scenario,
    model_path: row.model_path,
    history_json_path: row.history_json_path,
    episodes: Number(row.episodes),
    best_episode: row.best_episode !== null ? Number(row.best_episode) : null,
    best_reward: row.best_reward !== null ? Number(row.best_reward) : null,
    num_states: row.num_states !== null ? Number(row.num_states) : null,
    training_parameters: parseJson(row.training_parameters_json, {}),
    training_history: parseJson(row.training_history_json, null),
    is_pretrained_artifact: Boolean(row.is_pretrained_artifact),
    status: row.status,
    created_at: row.created_at,
  };
}

export async function listGaRuns({ userId = null, scenario = null, status = null, search = '', limit = 20, offset = 0 }) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('(g.is_pretrained_artifact = 1 OR e.user_id = ?)');
    params.push(userId);
  }
  if (scenario) {
    where.push('g.scenario = ?');
    params.push(scenario);
  }
  if (status) {
    where.push('g.status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(g.code LIKE ? OR g.scenario LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const pool = getPool();
  const [[[countRow]], [rows]] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS total FROM ga_runs g LEFT JOIN experiments e ON e.id = g.experiment_id ${whereClause}`,
      params
    ),
    pool.query(
      `SELECT g.*, e.user_id AS owner_user_id
       FROM ga_runs g
       LEFT JOIN experiments e ON e.id = g.experiment_id
       ${whereClause}
       ORDER BY g.created_at DESC, g.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  return { items: rows.map(normalizeGaRow), total: Number(countRow.total) };
}

export async function findGaByIdOrCode(idOrCode) {
  const isNumeric = /^\d+$/.test(String(idOrCode));
  const [rows] = await getPool().query(
    `SELECT g.*, e.user_id AS owner_user_id
     FROM ga_runs g
     LEFT JOIN experiments e ON e.id = g.experiment_id
     WHERE ${isNumeric ? 'g.id = ?' : 'g.code = ?'}
     LIMIT 1`,
    [isNumeric ? Number(idOrCode) : String(idOrCode)]
  );
  return normalizeGaRow(rows[0]);
}

export async function listRlModels({ userId = null, scenario = null, status = null, search = '', limit = 20, offset = 0 }) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('(r.is_pretrained_artifact = 1 OR e.user_id = ?)');
    params.push(userId);
  }
  if (scenario) {
    where.push('r.scenario = ?');
    params.push(scenario);
  }
  if (status) {
    where.push('r.status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(r.code LIKE ? OR r.policy_name LIKE ? OR r.scenario LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const pool = getPool();
  const [[[countRow]], [rows]] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS total FROM rl_models r LEFT JOIN experiments e ON e.id = r.experiment_id ${whereClause}`,
      params
    ),
    pool.query(
      `SELECT r.*, e.user_id AS owner_user_id
       FROM rl_models r
       LEFT JOIN experiments e ON e.id = r.experiment_id
       ${whereClause}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  return { items: rows.map(normalizeRlRow), total: Number(countRow.total) };
}

export async function findRlByIdOrCode(idOrCode) {
  const isNumeric = /^\d+$/.test(String(idOrCode));
  const [rows] = await getPool().query(
    `SELECT r.*, e.user_id AS owner_user_id
     FROM rl_models r
     LEFT JOIN experiments e ON e.id = r.experiment_id
     WHERE ${isNumeric ? 'r.id = ?' : 'r.code = ?'}
     LIMIT 1`,
    [isNumeric ? Number(idOrCode) : String(idOrCode)]
  );
  return normalizeRlRow(rows[0]);
}
