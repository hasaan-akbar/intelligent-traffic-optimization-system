import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, _res, next) {
  next(
    ApiError.notFound(
      `Route ${req.method} ${req.originalUrl} does not exist`,
      'ROUTE_NOT_FOUND'
    )
  );
}

function normalizeError(err) {
  if (err instanceof ApiError) {
    return err;
  }

  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return ApiError.badRequest('Malformed JSON request body', 'INVALID_JSON');
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return new ApiError(413, 'Uploaded file exceeds the maximum allowed size', 'FILE_TOO_LARGE');
  }

  if (err?.code === 'ER_DUP_ENTRY') {
    return ApiError.conflict('A record with the provided unique value already exists', 'DUPLICATE_ENTRY');
  }

  if (err?.code === 'ER_NO_REFERENCED_ROW_2') {
    return ApiError.badRequest('Referenced parent record does not exist', 'FOREIGN_KEY_VIOLATION');
  }

  if (err?.code === 'ER_ROW_IS_REFERENCED_2') {
    return ApiError.conflict(
      'Resource cannot be deleted because it is referenced by existing records',
      'RESOURCE_IN_USE'
    );
  }

  return new ApiError(500, 'An unexpected internal server error occurred', 'INTERNAL_ERROR');
}

export function errorHandler(err, req, res, _next) {
  const normalized = normalizeError(err);

  if (normalized.status >= 500) {
    logger.error('Unhandled server error', {
      method: req.method,
      path: req.originalUrl,
      code: err?.code,
      message: err?.message,
    });
  }

  const body = {
    success: false,
    detail: normalized.detail,
    error_code: normalized.error_code,
    status: normalized.status,
  };

  if (normalized.errors) {
    body.errors = normalized.errors;
  }

  return res.status(normalized.status).json(body);
}
