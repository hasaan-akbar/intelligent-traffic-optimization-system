import mysql from 'mysql2/promise';
import { env } from './env.js';

let pool = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.DB_HOST,
      port: env.DB_PORT,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
      waitForConnections: true,
      connectionLimit: env.DB_POOL_LIMIT,
      queueLimit: 0,
      timezone: 'Z',
      decimalNumbers: true,
      charset: 'utf8mb4',
    });
  }
  return pool;
}

export async function checkDatabaseConnection() {
  try {
    const conn = await getPool().getConnection();
    try {
      await conn.query('SELECT 1 AS ok');
      return { connected: true, error: null };
    } finally {
      conn.release();
    }
  } catch (err) {
    return { connected: false, error: err.message };
  }
}

export async function withTransaction(callback) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
