import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../../utils/ApiError.js';
import { assertReadableArtifact, assertWritablePath } from '../../../utils/fileGuard.js';

export function buildRlTrainingCommand(params, jobDir) {
  const policyOut = assertWritablePath(path.join(jobDir, 'rl_policy.json'));
  const historyOut = assertWritablePath(path.join(jobDir, 'rl_history.json'));

  const seeds = Array.isArray(params.seeds) && params.seeds.length > 0 ? params.seeds : [1, 2, 3];

  const args = [
    '--scenario',
    params.scenario,
    '--episodes',
    String(params.episodes ?? 20),
    '--seeds',
    ...seeds.map(String),
    '--end',
    String(params.end_time ?? 1200),
    '--seed',
    String(params.seed ?? 42),
    '--alpha',
    String(params.alpha ?? 0.1),
    '--gamma',
    String(params.gamma ?? 0.95),
    '--epsilon',
    String(params.epsilon ?? 1.0),
    '--epsilon-decay',
    String(params.epsilon_decay ?? 0.95),
    '--min-epsilon',
    String(params.min_epsilon ?? 0.05),
    '--decision-interval',
    String(params.decision_interval ?? 5),
    '--policy-out',
    policyOut,
    '--history-out',
    historyOut,
    '--overwrite',
  ];

  if (params.resume_policy_path) {
    const safeResume = assertReadableArtifact(params.resume_policy_path);
    args.push('--resume', safeResume);
  }
  if (params.evaluate_after) {
    args.push('--evaluate');
    if (Array.isArray(params.eval_seeds) && params.eval_seeds.length > 0) {
      args.push('--eval-seeds', ...params.eval_seeds.map(String));
    }
    if (params.eval_end !== undefined) {
      args.push('--eval-end', String(params.eval_end));
    }
  }

  return {
    scriptKey: 'trainRl',
    args,
    policyJsonPath: policyOut,
    resultJsonPath: historyOut,
    commandSummary: `train_rl.py --scenario ${params.scenario} --episodes ${params.episodes ?? 20}`,
  };
}

export async function parseRlTrainingResult(policyJsonPath, historyJsonPath) {
  let policyRaw;
  let historyRaw;
  try {
    [policyRaw, historyRaw] = await Promise.all([
      fs.readFile(policyJsonPath, 'utf8'),
      fs.readFile(historyJsonPath, 'utf8'),
    ]);
  } catch {
    throw new ApiError(500, 'RL training output JSON artifacts were not generated', 'MISSING_ML_ARTIFACT');
  }

  let policy;
  let history;
  try {
    policy = JSON.parse(policyRaw);
    history = JSON.parse(historyRaw);
  } catch {
    throw new ApiError(500, 'RL training JSON output is malformed', 'INVALID_ML_OUTPUT');
  }

  if (policy?.algorithm !== 'tabular_q_learning' || !policy?.q_table || !Array.isArray(history?.history)) {
    throw new ApiError(500, 'RL training output is missing required policy or history fields', 'INVALID_ML_OUTPUT');
  }

  return { policy, history };
}
