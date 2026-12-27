import fs from 'node:fs/promises';
import path from 'node:path';
import { constants as fsConstants } from 'node:fs';
import { PATHS } from '../../config/paths.js';
import { defaultProcessManager } from './pythonProcessManager.js';

const HEALTH_PROBE_CODE = [
  'import importlib.util, json, sys',
  'mods = ["traffic_ml", "cv2", "ultralytics", "numpy", "pandas", "traci", "matplotlib"]',
  'dep_status = {m: importlib.util.find_spec(m) is not None for m in mods}',
  'sumo_ok = False',
  'if dep_status["traffic_ml"]:',
  '    try:',
  '        from traffic_ml.config import resolve_sumo_binary',
  '        resolve_sumo_binary(False)',
  '        sumo_ok = True',
  '    except Exception:',
  '        sumo_ok = False',
  'print(json.dumps({"python_version": sys.version.split()[0], "dependencies": dep_status, "sumo_available": sumo_ok}))',
].join('\n');

const CACHE_TTL_MS = 15_000;

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export function createPythonHealthService({
  processManager = defaultProcessManager,
  paths = PATHS,
  cacheTtlMs = CACHE_TTL_MS,
} = {}) {
  let cachedResult = null;
  let cachedAt = 0;

  return async function checkPythonRuntimeHealth({ force = false } = {}) {
    const now = Date.now();
    if (!force && cachedResult && now - cachedAt < cacheTtlMs) {
      return cachedResult;
    }

    const executableExists = await processManager.verifyExecutable();
    if (!executableExists) {
      const unavailable = {
        ready: false,
        executable_found: false,
        python_version: null,
        traffic_ml_importable: false,
        sumo_available: false,
        dependencies: {},
        artifacts: {
          yolo_weights: false,
          ga_plans: false,
          rl_policies: false,
        },
        error: 'Configured Python executable was not found',
      };
      cachedResult = unavailable;
      cachedAt = now;
      return unavailable;
    }

    const [probe, yoloWeights, gaBal, rlBal] = await Promise.all([
      processManager.runProbe(HEALTH_PROBE_CODE, { timeoutMs: 15_000 }),
      fileExists(path.join(paths.projectRoot, 'ml-engine', 'artifacts', 'detector_models', 'yolo11n.pt')),
      fileExists(path.join(paths.projectRoot, 'ml-engine', 'artifacts', 'ga_best_plans', 'ga_balanced_val.json')),
      fileExists(path.join(paths.projectRoot, 'ml-engine', 'artifacts', 'rl_policies', 'rl_balanced.json')),
    ]);

    if (!probe.ok) {
      const failed = {
        ready: false,
        executable_found: true,
        python_version: null,
        traffic_ml_importable: false,
        sumo_available: false,
        dependencies: {},
        artifacts: {
          yolo_weights: yoloWeights,
          ga_plans: gaBal,
          rl_policies: rlBal,
        },
        error: probe.timedOut ? 'Python runtime health probe timed out' : 'Python runtime health probe failed',
      };
      cachedResult = failed;
      cachedAt = now;
      return failed;
    }

    let parsed;
    try {
      const lines = probe.stdout.trim().split(/\r?\n/);
      parsed = JSON.parse(lines[lines.length - 1]);
    } catch {
      const invalid = {
        ready: false,
        executable_found: true,
        python_version: null,
        traffic_ml_importable: false,
        sumo_available: false,
        dependencies: {},
        artifacts: {
          yolo_weights: yoloWeights,
          ga_plans: gaBal,
          rl_policies: rlBal,
        },
        error: 'Python runtime health probe returned invalid JSON',
      };
      cachedResult = invalid;
      cachedAt = now;
      return invalid;
    }

    const deps = parsed.dependencies || {};
    const trafficMlReady = Boolean(deps.traffic_ml);
    const coreDepsReady =
      trafficMlReady && Boolean(deps.numpy) && Boolean(deps.cv2) && Boolean(deps.ultralytics) && Boolean(deps.traci);

    const status = {
      ready: coreDepsReady,
      executable_found: true,
      python_version: parsed.python_version || null,
      traffic_ml_importable: trafficMlReady,
      sumo_available: Boolean(parsed.sumo_available),
      dependencies: deps,
      artifacts: {
        yolo_weights: yoloWeights,
        ga_plans: gaBal,
        rl_policies: rlBal,
      },
      error: coreDepsReady ? null : 'One or more required ML Engine Python dependencies are missing',
    };

    cachedResult = status;
    cachedAt = now;
    return status;
  };
}

export const checkPythonRuntimeHealth = createPythonHealthService();
export default checkPythonRuntimeHealth;
