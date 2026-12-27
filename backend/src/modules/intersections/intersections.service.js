import crypto from 'node:crypto';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertReadableArtifact } from '../../utils/fileGuard.js';
import { parsePagination } from '../../utils/pagination.js';
import * as intersectionsRepo from './intersections.repository.js';

const DEFAULT_PHASE_CONFIG = {
  sumo_green_phases: 2,
  min_green_duration: 10,
  max_green_duration: 60,
  yellow_interval: 3,
  clearance_interval: 0,
  phases: [
    { id: 'P0', name: 'NS_GREEN', movements: 'North/South Through & Turns', greenSeconds: 42, yellowSeconds: 3, clearanceSeconds: 0 },
    { id: 'P2', name: 'EW_GREEN', movements: 'East/West Through & Turns', greenSeconds: 42, yellowSeconds: 3, clearanceSeconds: 0 },
  ],
};

const DEFAULT_APPROACHES_CONFIG = [
  { direction: 'North', edgeId: 'N_C', lanes: 2, allocation: 'Incoming 2-lane approach', lengthMeters: 250 },
  { direction: 'East', edgeId: 'E_C', lanes: 2, allocation: 'Incoming 2-lane approach', lengthMeters: 250 },
  { direction: 'South', edgeId: 'S_C', lanes: 2, allocation: 'Incoming 2-lane approach', lengthMeters: 250 },
  { direction: 'West', edgeId: 'W_C', lanes: 2, allocation: 'Incoming 2-lane approach', lengthMeters: 250 },
];

function normalizeRelativeSumoPath(inputPath) {
  const resolved = assertReadableArtifact(inputPath);
  const rel = path.relative(PATHS.projectRoot, resolved).replace(/\\/g, '/');
  return { rel, basename: path.basename(resolved) };
}

export async function listIntersections(query) {
  const { page, limit, offset, sortBy, sortDir, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['code', 'name', 'status', 'updated_at', 'created_at'],
    defaultSortBy: 'created_at',
    defaultSortDir: 'desc',
  });

  const { items, total, summary } = await intersectionsRepo.listIntersections({
    limit,
    offset,
    sortBy,
    sortDir,
    search,
    status: query.status,
    density: query.density,
  });

  return { items, page, limit, total, summary };
}

export async function getIntersectionById(idOrCode) {
  const found = await intersectionsRepo.findByIdOrCode(idOrCode);
  if (!found) {
    throw ApiError.notFound('Intersection not found.', 'INTERSECTION_NOT_FOUND');
  }
  return found;
}

export async function createIntersection(user, payload) {
  const { rel, basename } = normalizeRelativeSumoPath(payload.network_config_path);
  const code =
    payload.code?.toUpperCase() ||
    `INT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  return intersectionsRepo.createIntersection({
    code,
    name: payload.name,
    description: payload.description ?? null,
    network_config_path: rel,
    net_file: basename,
    tls_id: payload.tls_id || 'C',
    approaches_count: 4,
    controller_type: payload.controller_type ?? 'fixed_time',
    status: payload.status || 'Active',
    density: payload.density || 'Moderate',
    speed_limit: payload.speed_limit || '13.89 m/s (50 km/h)',
    phase_config: payload.phase_config || DEFAULT_PHASE_CONFIG,
    approaches_config: payload.approaches_config || DEFAULT_APPROACHES_CONFIG,
    created_by: user.id,
  });
}

export async function updateIntersection(user, idOrCode, payload) {
  const existing = await getIntersectionById(idOrCode);
  if (user.role !== 'admin' && existing.created_by !== user.id) {
    throw ApiError.forbidden(
      'You do not have permission to modify this intersection.',
      'FORBIDDEN'
    );
  }

  const patch = { ...payload };
  if (payload.network_config_path !== undefined) {
    const { rel, basename } = normalizeRelativeSumoPath(payload.network_config_path);
    patch.network_config_path = rel;
    patch.net_file = basename;
  }

  return intersectionsRepo.updateIntersection(existing.id, patch);
}

export async function updateIntersectionStatus(user, idOrCode, { status }) {
  const existing = await getIntersectionById(idOrCode);
  if (user.role !== 'admin' && existing.created_by !== user.id) {
    throw ApiError.forbidden(
      'You do not have permission to change this intersection status.',
      'FORBIDDEN'
    );
  }
  return intersectionsRepo.updateIntersection(existing.id, { status });
}

export async function deleteIntersection(user, idOrCode) {
  const existing = await getIntersectionById(idOrCode);
  if (existing.is_project_sumo) {
    throw ApiError.forbidden(
      'Canonical project SUMO intersection cannot be deleted.',
      'PROTECTED_INTERSECTION'
    );
  }
  if (user.role !== 'admin' && existing.created_by !== user.id) {
    throw ApiError.forbidden(
      'You do not have permission to delete this intersection.',
      'FORBIDDEN'
    );
  }
  await intersectionsRepo.deleteIntersection(existing.id);
  return { deleted_id: existing.id, code: existing.code };
}

export async function getIntersectionExperiments(user, idOrCode, query) {
  const existing = await getIntersectionById(idOrCode);
  const { page, limit, offset } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const userIdFilter = user.role === 'admin' || user.role === 'researcher' ? null : user.id;
  const { items, total } = await intersectionsRepo.getIntersectionExperiments(existing.id, {
    userId: userIdFilter,
    limit,
    offset,
  });
  return { items, page, limit, total };
}

export async function getIntersectionMetrics(user, idOrCode) {
  const existing = await getIntersectionById(idOrCode);
  const userIdFilter = user.role === 'admin' || user.role === 'researcher' ? null : user.id;
  const metrics = await intersectionsRepo.getIntersectionMetrics(existing.id, {
    userId: userIdFilter,
  });
  return { intersection_id: existing.id, code: existing.code, metrics };
}
