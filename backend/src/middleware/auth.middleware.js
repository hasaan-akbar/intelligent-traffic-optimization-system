import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findById } from '../modules/auth/auth.repository.js';
import { ApiError } from '../utils/ApiError.js';

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return next(ApiError.unauthorized('Authorization Bearer token is required', 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(ApiError.unauthorized('Authorization Bearer token is empty', 'UNAUTHORIZED'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        return next(ApiError.unauthorized('Authentication token has expired', 'TOKEN_EXPIRED'));
      }
      return next(ApiError.unauthorized('Invalid or malformed authentication token', 'INVALID_TOKEN'));
    }

    const userId = Number(payload?.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      return next(ApiError.unauthorized('Invalid token subject', 'INVALID_TOKEN'));
    }

    const user = await findById(userId);
    if (!user) {
      return next(ApiError.unauthorized('Authenticated user account no longer exists', 'UNAUTHORIZED'));
    }

    if (!user.is_active) {
      return next(
        ApiError.forbidden('Account is deactivated. Contact an administrator.', 'ACCOUNT_DISABLED')
      );
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          'You do not have permission to access this resource',
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}
