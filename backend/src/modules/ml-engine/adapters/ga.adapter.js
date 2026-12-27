import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../../utils/ApiError.js';
import { assertWritablePath } from '../../../utils/fileGuard.js';

export function buildGaOptimizationCommand(params, jobDir) {
  const planOut = assertWritablePath(path.join(jobDir, 'ga_plan.json'));
  const historyOut = assertWritablePath(path.join(jobDir, 'ga_history.json'));

  const seeds = Array.isArray(params.seeds) && params.seeds.length > 0 ? params.seeds : [1, 2];

  const args = [
    '--scenario',
    params.scenario,
    '--population',
    String(params.population_size ?? 12),
    '--generations',
    String(params.generations ?? 10),
    '--end',
    String(params.end_time ?? 1200),
    '--seeds',
    ...seeds.map(String),
    '--seed',
    String(params.seed ?? 42),
    '--crossover-rate',
    String(params.crossover_rate ?? 0.8),
    '--mutation-rate',
    String(params.mutation_rate ?? 0.15),
    '--mutation-sigma',
    String(params.mutation_sigma ?? 5.0),
    '--elitism',
    String(params.elitism ?? 2),
    '--tournament-k',
    String(params.tournament_k ?? 3),
    '--out',
    planOut,
    '--history-out',
    historyOut,
  ];

  return {
    scriptKey: 'optimizeGa',
    args,
    planJsonPath: planOut,
    resultJsonPath: historyOut,
    commandSummary: `optimize_ga.py --scenario ${params.scenario} --population ${params.population_size ?? 12} --generations ${params.generations ?? 10}`,
  };
}

export async function parseGaOptimizationResult(planJsonPath, historyJsonPath) {
  let planRaw;
  let historyRaw;
  try {
    [planRaw, historyRaw] = await Promise.all([
      fs.readFile(planJsonPath, 'utf8'),
      fs.readFile(historyJsonPath, 'utf8'),
    ]);
  } catch {
    throw new ApiError(500, 'GA optimization output JSON artifacts were not generated', 'MISSING_ML_ARTIFACT');
  }

  let plan;
  let history;
  try {
    plan = JSON.parse(planRaw);
    history = JSON.parse(historyRaw);
  } catch {
    throw new ApiError(500, 'GA optimization JSON output is malformed', 'INVALID_ML_OUTPUT');
  }

  if (typeof plan?.g_ns !== 'number' || typeof plan?.g_ew !== 'number' || !Array.isArray(history?.history)) {
    throw new ApiError(500, 'GA optimization output is missing required timing plan or history fields', 'INVALID_ML_OUTPUT');
  }

  return { plan, history };
}
