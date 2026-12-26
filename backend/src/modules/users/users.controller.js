import { sendPaginated, sendSuccess } from '../../utils/response.js';
import * as usersService from './users.service.js';

export async function getProfile(req, res, next) {
  try {
    const user = await usersService.getProfile(req.user.id);
    return sendSuccess(res, user, 'User profile retrieved', 200);
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const updated = await usersService.updateProfile(req.user.id, req.body);
    return sendSuccess(res, updated, 'User profile updated', 200);
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const result = await usersService.changePassword(req.user.id, req.body);
    return sendSuccess(res, result, 'Password changed successfully', 200);
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const result = await usersService.listUsers(req.query);
    return sendPaginated(res, result, 'Users retrieved successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getUserById(req, res, next) {
  try {
    const user = await usersService.getUserById(req.user, req.params.id);
    return sendSuccess(res, user, 'User details retrieved', 200);
  } catch (err) {
    return next(err);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const updated = await usersService.updateUserStatus(req.user, req.params.id, req.body);
    return sendSuccess(res, updated, 'User account status updated', 200);
  } catch (err) {
    return next(err);
  }
}
