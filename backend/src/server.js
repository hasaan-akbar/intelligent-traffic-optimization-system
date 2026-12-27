import { createApp } from './app.js';
import { checkDatabaseConnection, closePool } from './config/database.js';
import { env } from './config/env.js';
import { ensureStorageDirectories } from './config/paths.js';
import { recoverStaleJobs } from './modules/ml-engine/jobs.repository.js';
import { defaultProcessManager } from './modules/ml-engine/pythonProcessManager.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await ensureStorageDirectories();

  const dbCheck = await checkDatabaseConnection();
  if (!dbCheck.connected) {
    logger.warn('Starting server while MySQL is unreachable; /api/health will report degraded', {
      host: env.DB_HOST,
      port: env.DB_PORT,
      database: env.DB_NAME,
    });
  } else {
    logger.info('MySQL connection pool verified', {
      host: env.DB_HOST,
      port: env.DB_PORT,
      database: env.DB_NAME,
    });
    const recovered = await recoverStaleJobs();
    if (recovered > 0) {
      logger.warn('Recovered stale background jobs from previous server run', { count: recovered });
    }
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('ITSOS Express backend listening', {
      port: env.PORT,
      env: env.NODE_ENV,
      apiPrefix: '/api',
    });
  });

  async function shutdown(signal) {
    logger.info('Graceful shutdown initiated', { signal });
    defaultProcessManager.terminateAll();
    server.close(async () => {
      await closePool();
      logger.info('HTTP server, ML child processes, and MySQL pool closed');
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start ITSOS backend', { error: err.message });
  process.exit(1);
});
