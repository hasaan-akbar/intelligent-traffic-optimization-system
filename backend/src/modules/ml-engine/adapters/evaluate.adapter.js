import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../../utils/ApiError.js';
import { assertReadableArtifact, assertWritablePath } from '../../../utils/fileGuard.js';

export const EVAL_SUPPORTED_SCENARIOS = ['balanced', 'rush_hour'];

export function buildEvaluateControllerCommand(params, jobDir) {
  const scenarios = Array.isArray(params.scenarios)
    ? params.scenarios
    : [params.scenario];

  for (const scen of scenarios) {
    if (!EVAL_SUPPORTED_SCENARIOS.includes(scen)) {
      throw ApiError.badRequest(
        `Scenario "${scen}" is not supported by evaluate_controller.py. Supported scenarios: ${EVAL_SUPPORTED_SCENARIOS.join(', ')}.`,
        'UNSUPPORTED_SCENARIO'
      );
    }
  }

  const csvOut = assertWritablePath(path.join(jobDir, 'eval.csv'));
  const jsonOut = assertWritablePath(path.join(jobDir, 'eval.json'));
  const seeds = Array.isArray(params.seeds) && params.seeds.length > 0 ? params.seeds : [101];

  const args = [
    '--controller',
    params.controller,
    '--scenario',
    ...scenarios,
    '--seeds',
    ...seeds.map(String),
    '--out',
    csvOut,
    '--json-out',
    jsonOut,
    '--overwrite',
  ];

  if (params.end_time !== undefined && params.end_time !== null) {
    args.push('--end', String(params.end_time));
  }

  if (params.controller === 'fixed_time') {
    if (params.green_ns !== undefined) args.push('--green-ns', String(params.green_ns));
    if (params.green_ew !== undefined) args.push('--green-ew', String(params.green_ew));
  } else if (params.controller === 'ga') {
    if (!params.ga_plan_path) {
      throw ApiError.badRequest(
        'ga_plan_path is required when evaluating the GA controller.',
        'MISSING_POLICY_ARTIFACT'
      );
    }
    args.push('--ga-plan', assertReadableArtifact(params.ga_plan_path));
  } else if (params.controller === 'rl') {
    if (params.rl_policy_path) {
      args.push('--policy', assertReadableArtifact(params.rl_policy_path));
    }
  }

  return {
    scriptKey: 'evaluateController',
    args,
    csvPath: csvOut,
    resultJsonPath: jsonOut,
    commandSummary: `evaluate_controller.py --controller ${params.controller} --scenario ${scenarios.join(',')}`,
  };
}

export async function parseEvaluateControllerResult(jsonPath) {
  let raw;
  try {
    raw = await fs.readFile(jsonPath, 'utf8');
  } catch {
    throw new ApiError(500, 'Controller evaluation JSON artifact was not generated', 'MISSING_ML_ARTIFACT');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(500, 'Controller evaluation JSON output is malformed', 'INVALID_ML_OUTPUT');
  }

  if (!Array.isArray(parsed?.episodes) || !parsed?.summary) {
    throw new ApiError(500, 'Controller evaluation JSON is missing episodes or summary fields', 'INVALID_ML_OUTPUT');
  }

  return parsed;
}
