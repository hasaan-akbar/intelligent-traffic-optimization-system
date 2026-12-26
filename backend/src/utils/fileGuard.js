import path from 'node:path';
import { PATHS } from '../config/paths.js';
import { ApiError } from './ApiError.js';

function normalizeForComparison(filePath) {
  const resolved = path.resolve(filePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function isPathInside(targetPath, parentDir) {
  const normalizedTarget = normalizeForComparison(targetPath);
  const normalizedParent = normalizeForComparison(parentDir);
  if (normalizedTarget === normalizedParent) return true;
  const prefix = normalizedParent.endsWith(path.sep)
    ? normalizedParent
    : `${normalizedParent}${path.sep}`;
  return normalizedTarget.startsWith(prefix);
}

/**
 * Ensures any backend write or delete operation targets ONLY backend/storage/
 * and NEVER touches frontend/, ml-engine/, simulation/, or datasets/.
 */
export function assertWritablePath(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') {
    throw ApiError.badRequest('Target file path is required', 'INVALID_FILE_PATH');
  }
  const resolved = path.resolve(targetPath);

  for (const protectedRoot of PATHS.protectedRoots) {
    if (isPathInside(resolved, protectedRoot)) {
      throw ApiError.forbidden(
        'Write or delete operations inside protected project directories are prohibited',
        'PROTECTED_PATH_VIOLATION'
      );
    }
  }

  if (!isPathInside(resolved, PATHS.storageRoot)) {
    throw ApiError.forbidden(
      'Write or delete operations are strictly restricted to backend/storage/',
      'STORAGE_BOUNDARY_VIOLATION'
    );
  }

  return resolved;
}

/**
 * Ensures any file read/stream operation targets an approved read-only or storage root,
 * preventing path traversal (../) outside project boundaries.
 */
export function assertReadableArtifact(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') {
    throw ApiError.badRequest('Artifact path is required', 'INVALID_FILE_PATH');
  }
  const resolved = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(PATHS.projectRoot, targetPath);

  const allowed = PATHS.readableArtifactRoots.some((root) => isPathInside(resolved, root));
  if (!allowed) {
    throw ApiError.forbidden(
      'Access to the requested file path is outside approved artifact directories',
      'ARTIFACT_PATH_FORBIDDEN'
    );
  }

  return resolved;
}
