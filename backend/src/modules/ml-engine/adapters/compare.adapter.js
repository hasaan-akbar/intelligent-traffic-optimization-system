import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../../utils/ApiError.js';
import { assertReadableArtifact, assertWritablePath } from '../../../utils/fileGuard.js';
import { EVAL_SUPPORTED_SCENARIOS } from './evaluate.adapter.js';

export function buildCompareControllersCommand(params, jobDir) {
  const scenarios =
    Array.isArray(params.scenarios) && params.scenarios.length > 0
      ? params.scenarios
      : ['balanced', 'rush_hour'];

  for (const scen of scenarios) {
    if (!EVAL_SUPPORTED_SCENARIOS.includes(scen)) {
      throw ApiError.badRequest(
        `Scenario "${scen}" is not supported by compare_controllers.py. Supported scenarios: ${EVAL_SUPPORTED_SCENARIOS.join(', ')}.`,
        'UNSUPPORTED_SCENARIO'
      );
    }
  }

  const controllers =
    Array.isArray(params.controllers) && params.controllers.length > 0
      ? params.controllers
      : ['fixed_time', 'ga', 'rl'];

  const seeds = Array.isArray(params.seeds) && params.seeds.length > 0 ? params.seeds : [101];
  const safeOutDir = assertWritablePath(jobDir);
  const summaryJsonPath = assertWritablePath(
    path.join(safeOutDir, 'phase5_evaluation_summary.json')
  );

  const args = [
    '--scenarios',
    ...scenarios,
    '--controllers',
    ...controllers,
    '--seeds',
    ...seeds.map(String),
    '--end',
    String(params.end_time ?? 3600),
    '--out-dir',
    safeOutDir,
  ];

  if (params.ga_balanced_plan) {
    args.push('--ga-balanced', assertReadableArtifact(params.ga_balanced_plan));
  }
  if (params.ga_rush_hour_plan) {
    args.push('--ga-rush-hour', assertReadableArtifact(params.ga_rush_hour_plan));
  }
  if (params.rl_balanced_policy) {
    args.push('--rl-balanced', assertReadableArtifact(params.rl_balanced_policy));
  }
  if (params.rl_rush_hour_policy) {
    args.push('--rl-rush-hour', assertReadableArtifact(params.rl_rush_hour_policy));
  }

  return {
    scriptKey: 'compareControllers',
    args,
    outputDir: safeOutDir,
    resultJsonPath: summaryJsonPath,
    commandSummary: `compare_controllers.py --scenarios ${scenarios.join(',')} --controllers ${controllers.join(',')}`,
  };
}

export async function parseCompareControllersResult(summaryJsonPath) {
  let raw;
  try {
    raw = await fs.readFile(summaryJsonPath, 'utf8');
  } catch {
    throw new ApiError(500, 'Comparison evaluation summary JSON was not generated', 'MISSING_ML_ARTIFACT');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(500, 'Comparison evaluation summary JSON is malformed', 'INVALID_ML_OUTPUT');
  }

  if (!parsed?.metadata || !Array.isArray(parsed?.summary)) {
    throw new ApiError(500, 'Comparison evaluation summary JSON is missing required fields', 'INVALID_ML_OUTPUT');
  }

  return parsed;
}
