export class ApiError extends Error {
  constructor(status, detail, errorCode = 'INTERNAL_ERROR', errors = undefined) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.error_code = errorCode;
    if (errors !== undefined) {
      this.errors = errors;
    }
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(detail, errorCode = 'VALIDATION_ERROR', errors = undefined) {
    return new ApiError(400, detail, errorCode, errors);
  }

  static unauthorized(detail = 'Authentication required', errorCode = 'UNAUTHORIZED') {
    return new ApiError(401, detail, errorCode);
  }

  static forbidden(detail = 'Insufficient permissions', errorCode = 'FORBIDDEN') {
    return new ApiError(403, detail, errorCode);
  }

  static notFound(detail = 'Resource not found', errorCode = 'NOT_FOUND') {
    return new ApiError(404, detail, errorCode);
  }

  static conflict(detail, errorCode = 'CONFLICT') {
    return new ApiError(409, detail, errorCode);
  }

  static serviceUnavailable(detail = 'Service unavailable', errorCode = 'SERVICE_UNAVAILABLE') {
    return new ApiError(503, detail, errorCode);
  }
}

export default ApiError;
