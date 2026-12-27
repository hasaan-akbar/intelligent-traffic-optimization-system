import fs from 'node:fs/promises';
import { ApiError } from '../../utils/ApiError.js';
import { assertReadableArtifact } from '../../utils/fileGuard.js';
import { parsePagination } from '../../utils/pagination.js';
import { compareExperiments } from '../experiments/experiments.service.js';
import * as optRepo from './optimization.repository.js';

async function readArtifactJsonSafely(relPath) {
  if (!relPath) {
    return { status: 'not_configured', data: null };
  }
  let resolved;
  try {
    resolved = assertReadableArtifact(relPath);
  } catch {
    return { status: 'forbidden_path', data: null };
  }

  let raw;
  try {
    raw = await fs.readFile(resolved, 'utf8');
  } catch {
    return { status: 'missing', data: null };
  }

  try {
    return { status: 'verified', data: JSON.parse(raw) };
  } catch {
    return { status: 'invalid_json', data: null };
  }
}

function assertArtifactAccess(user, record) {
  const canViewAll = user.role === 'admin' || user.role === 'researcher';
  if (
    !canViewAll &&
    !record.is_pretrained_artifact &&
    record.owner_user_id !== null &&
    Number(record.owner_user_id) !== Number(user.id)
  ) {
    throw ApiError.forbidden('You do not have permission to access this optimization record.', 'FORBIDDEN');
  }
}

export async function listGaRuns(user, query) {
  const { page, limit, offset, search } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const userIdFilter = user.role === 'admin' || user.role === 'researcher' ? null : user.id;
  const { items, total } = await optRepo.listGaRuns({
    userId: userIdFilter,
    scenario: query.scenario || null,
    status: query.status || null,
    search,
    limit,
    offset,
  });
  return { items, page, limit, total };
}

export async function getGaRunDetails(user, idOrCode) {
  const run = await optRepo.findGaByIdOrCode(idOrCode);
  if (!run) {
    throw ApiError.notFound('GA optimization run not found.', 'GA_RUN_NOT_FOUND');
  }
  assertArtifactAccess(user, run);

  const planArtifact = await readArtifactJsonSafely(run.plan_path);
  return {
    ...run,
    artifact_status: planArtifact.status,
    artifact_plan: planArtifact.data,
  };
}

export async function listRlModels(user, query) {
  const { page, limit, offset, search } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const userIdFilter = user.role === 'admin' || user.role === 'researcher' ? null : user.id;
  const { items, total } = await optRepo.listRlModels({
    userId: userIdFilter,
    scenario: query.scenario || null,
    status: query.status || null,
    search,
    limit,
    offset,
  });
  return { items, page, limit, total };
}

export async function getRlModelDetails(user, idOrCode) {
  const model = await optRepo.findRlByIdOrCode(idOrCode);
  if (!model) {
    throw ApiError.notFound('RL model record not found.', 'RL_MODEL_NOT_FOUND');
  }
  assertArtifactAccess(user, model);

  const policyArtifact = await readArtifactJsonSafely(model.model_path);
  const policyMeta =
    policyArtifact.status === 'verified'
      ? {
          schema_version: policyArtifact.data?.schema_version ?? null,
          algorithm: policyArtifact.data?.algorithm ?? null,
          state_encoder: policyArtifact.data?.state_encoder ?? null,
          agent_config: policyArtifact.data?.agent_config ?? null,
          metadata: policyArtifact.data?.metadata ?? null,
          q_table_state_count:
            policyArtifact.data?.q_table && typeof policyArtifact.data.q_table === 'object'
              ? Object.keys(policyArtifact.data.q_table).length
              : 0,
        }
      : null;

  return {
    ...model,
    artifact_status: policyArtifact.status,
    verified_trained:
      policyArtifact.status === 'verified' &&
      Boolean(policyMeta?.q_table_state_count > 0) &&
      model.status === 'READY',
    policy_metadata: policyMeta,
  };
}

export async function compareControllers(user, query) {
  if (query.source === 'phase5') {
    const phase5 = await readArtifactJsonSafely(
      'datasets/processed/phase5/phase5_evaluation_summary.json'
    );
    if (phase5.status !== 'verified') {
      throw ApiError.notFound(
        'Verified Phase 5 benchmark summary artifact is unavailable.',
        'PHASE5_ARTIFACT_UNAVAILABLE'
      );
    }
    return {
      source: 'phase5_verified_benchmark',
      metadata: phase5.data.metadata,
      interpretation: phase5.data.interpretation,
      summary: phase5.data.summary,
      comparisons: phase5.data.comparisons,
    };
  }

  const ids = query.ids
    ? String(query.ids)
        .split(',')
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter((n) => Number.isInteger(n) && n > 0)
    : null;

  return compareExperiments(user, {
    ids,
    intersectionId: query.intersection_id,
    scenario: query.scenario,
  });
}
