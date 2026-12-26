import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

function resolveFromBackend(target) {
  return path.isAbsolute(target) ? path.resolve(target) : path.resolve(backendRoot, target);
}

const projectRoot = resolveFromBackend(env.PROJECT_ROOT);
const storageRoot = resolveFromBackend(env.STORAGE_DIR);
const pythonExecutable = resolveFromBackend(env.PYTHON_EXECUTABLE);

export const PATHS = Object.freeze({
  backendRoot,
  projectRoot,
  pythonExecutable,

  // Writable runtime storage directories (exclusively inside backend/storage)
  storageRoot,
  uploadsVideosDir: path.join(storageRoot, 'uploads', 'videos'),
  jobsDir: path.join(storageRoot, 'jobs'),
  reportsDir: path.join(storageRoot, 'reports'),

  // Database SQL files
  databaseDir: path.join(projectRoot, 'database'),
  schemaSqlFile: path.join(projectRoot, 'database', 'schema.sql'),
  migrationsDir: path.join(projectRoot, 'database', 'migrations'),
  seedSqlFile: path.join(projectRoot, 'database', 'seed.sql'),

  // Protected read-only project roots (MUST NEVER be written/deleted by backend)
  protectedRoots: Object.freeze([
    path.join(projectRoot, 'frontend'),
    path.join(projectRoot, 'ml-engine'),
    path.join(projectRoot, 'simulation'),
    path.join(projectRoot, 'datasets'),
  ]),

  // Whitelisted read-only roots for serving artifacts/datasets
  readableArtifactRoots: Object.freeze([
    storageRoot,
    path.join(projectRoot, 'ml-engine', 'artifacts'),
    path.join(projectRoot, 'datasets', 'processed'),
    path.join(projectRoot, 'datasets', 'raw'),
    path.join(projectRoot, 'simulation'),
  ]),

  // Verified Python ML Engine CLI scripts (read-only)
  mlScripts: Object.freeze({
    analyzeVideo: path.join(projectRoot, 'ml-engine', 'scripts', 'analyze_video.py'),
    optimizeGa: path.join(projectRoot, 'ml-engine', 'scripts', 'optimize_ga.py'),
    trainRl: path.join(projectRoot, 'ml-engine', 'scripts', 'train_rl.py'),
    evaluateController: path.join(projectRoot, 'ml-engine', 'scripts', 'evaluate_controller.py'),
    compareControllers: path.join(projectRoot, 'ml-engine', 'scripts', 'compare_controllers.py'),
  }),
});

export async function ensureStorageDirectories() {
  const dirs = [PATHS.uploadsVideosDir, PATHS.jobsDir, PATHS.reportsDir];
  for (const dir of dirs) {
    await fs.mkdir(dir, { recursive: true });
  }
  return dirs;
}

export default PATHS;
