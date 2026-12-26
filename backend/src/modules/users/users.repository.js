import { getPool } from '../../config/database.js';

const SAFE_USER_COLUMNS = 'id, name, email, role, is_active, created_at, updated_at';

const SORT_COLUMN_MAP = {
  created_at: 'created_at',
  name: 'name',
  email: 'email',
  role: 'role',
};

function normalizeUserRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function findById(id) {
  const [rows] = await getPool().query(
    `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  return normalizeUserRow(rows[0]);
}

export async function findByIdWithHash(id) {
  const [rows] = await getPool().query(
    `SELECT ${SAFE_USER_COLUMNS}, password_hash FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) return null;
  return {
    ...normalizeUserRow(rows[0]),
    password_hash: rows[0].password_hash,
  };
}

export async function findByEmailExcludingId(email, excludeId) {
  const [rows] = await getPool().query(
    'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
    [email, excludeId]
  );
  return rows[0] || null;
}

export async function updateProfile(id, { name, email }) {
  const fields = [];
  const params = [];

  if (name !== undefined) {
    fields.push('name = ?');
    params.push(name);
  }
  if (email !== undefined) {
    fields.push('email = ?');
    params.push(email);
  }

  if (fields.length === 0) {
    return findById(id);
  }

  params.push(id);
  await getPool().query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
  return findById(id);
}

export async function updatePasswordHash(id, passwordHash) {
  await getPool().query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

export async function updateStatus(id, isActive) {
  await getPool().query('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return findById(id);
}

export async function listUsers({
  limit,
  offset,
  sortBy,
  sortDir,
  search,
  role,
  isActive,
}) {
  const where = [];
  const params = [];

  if (search) {
    where.push('(name LIKE ? OR email LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }

  if (role) {
    where.push('role = ?');
    params.push(role);
  }

  if (isActive !== undefined) {
    where.push('is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const safeSortCol = SORT_COLUMN_MAP[sortBy] || 'created_at';
  const safeSortDir = sortDir === 'asc' ? 'ASC' : 'DESC';

  const [[countRow]] = await getPool().query(
    `SELECT COUNT(*) AS total FROM users ${whereClause}`,
    params
  );

  const [rows] = await getPool().query(
    `SELECT ${SAFE_USER_COLUMNS}
     FROM users
     ${whereClause}
     ORDER BY ${safeSortCol} ${safeSortDir}, id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(normalizeUserRow),
    total: Number(countRow.total),
  };
}
