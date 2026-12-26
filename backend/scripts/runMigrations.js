import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';
import { PATHS } from '../src/config/paths.js';
import { logger } from '../src/utils/logger.js';

const MIGRATIONS_TABLE = 'schema_migrations';

async function ensureDatabaseExists() {
  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    multipleStatements: false,
  });

  try {
    const [rows] = await conn.query(
      'SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ?',
      [env.DB_NAME]
    );
    if (rows.length === 0) {
      await conn.query(
        `CREATE DATABASE \`${env.DB_NAME.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      logger.info('Created MySQL database', { database: env.DB_NAME });
    } else {
      logger.info('Target MySQL database already exists (preserving existing data)', {
        database: env.DB_NAME,
      });
    }
  } finally {
    await conn.end();
  }
}

async function ensureMigrationsTable(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      filename VARCHAR(255) NOT NULL,
      executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_schema_migrations_filename (filename)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function runMigrations() {
  await ensureDatabaseExists();

  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    multipleStatements: true,
  });

  try {
    await ensureMigrationsTable(conn);

    const [executedRows] = await conn.query(`SELECT filename FROM ${MIGRATIONS_TABLE}`);
    const executedSet = new Set(executedRows.map((r) => r.filename));

    const entries = await fs.readdir(PATHS.migrationsDir);
    const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();

    if (sqlFiles.length === 0) {
      logger.warn('No migration files found', { dir: PATHS.migrationsDir });
      return { applied: [], skipped: [] };
    }

    const applied = [];
    const skipped = [];

    for (const filename of sqlFiles) {
      if (executedSet.has(filename)) {
        skipped.push(filename);
        logger.info('Skipping already applied migration', { filename });
        continue;
      }

      const fullPath = path.join(PATHS.migrationsDir, filename);
      const sql = await fs.readFile(fullPath, 'utf8');

      logger.info('Applying migration', { filename });
      await conn.beginTransaction();
      try {
        await conn.query(sql);
        await conn.query(`INSERT INTO ${MIGRATIONS_TABLE} (filename) VALUES (?)`, [filename]);
        await conn.commit();
        applied.push(filename);
        logger.info('Migration applied successfully', { filename });
      } catch (err) {
        await conn.rollback();
        logger.error('Migration failed and rolled back', { filename, error: err.message });
        throw err;
      }
    }

    return { applied, skipped };
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(PATHS.backendRoot, 'scripts/runMigrations.js')) {
  runMigrations()
    .then(({ applied, skipped }) => {
      logger.info('Migration run finished', {
        appliedCount: applied.length,
        skippedCount: skipped.length,
      });
      process.exit(0);
    })
    .catch((err) => {
      logger.error('Migration runner exited with error', { error: err.message });
      process.exit(1);
    });
}
