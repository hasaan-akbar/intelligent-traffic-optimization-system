import { getPool } from '../../config/database.js';

const SAFE_USER_COLUMNS = 'id, name, email, role, is_active, created_at, updated_at';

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

export async function findByEmail(email) {
  const [rows] = await getPool().query(
    `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`,
    [email]
  );
  return normalizeUserRow(rows[0]);
}

export async function findByEmailWithHash(email) {
  const [rows] = await getPool().query(
    `SELECT ${SAFE_USER_COLUMNS}, password_hash FROM users WHERE email = ? LIMIT 1`,
    [email]
  );
  if (!rows[0]) return null;
  return {
    ...normalizeUserRow(rows[0]),
    password_hash: rows[0].password_hash,
  };
}

export async function createUser({ name, email, passwordHash, role = 'registered_user' }) {
  const [result] = await getPool().query(
    'INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)',
    [name, email, passwordHash, role]
  );
  return findById(result.insertId);
}
