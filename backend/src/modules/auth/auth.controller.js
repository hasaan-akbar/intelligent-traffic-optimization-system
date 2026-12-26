import { sendCreated, sendSuccess } from '../../utils/response.js';
import * as authService from './auth.service.js';

export async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    return sendCreated(res, result, 'Account registered successfully');
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    return sendSuccess(res, result, 'Authentication successful', 200);
  } catch (err) {
    return next(err);
  }
}

export async function logout(_req, res, next) {
  try {
    const result = await authService.logout();
    return sendSuccess(res, result, 'Logged out successfully', 200);
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await authService.getMe(req.user.id);
    return sendSuccess(res, user, 'Authenticated user profile retrieved', 200);
  } catch (err) {
    return next(err);
  }
}
