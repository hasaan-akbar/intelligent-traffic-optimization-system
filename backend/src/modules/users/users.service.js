import bcrypt from 'bcryptjs';
import { ApiError } from '../../utils/ApiError.js';
import { parsePagination } from '../../utils/pagination.js';
import { BCRYPT_ROUNDS } from '../auth/auth.service.js';
import * as usersRepo from './users.repository.js';

export async function getProfile(userId) {
  const user = await usersRepo.findById(userId);
  if (!user) {
    throw ApiError.notFound('User profile not found.', 'USER_NOT_FOUND');
  }
  return user;
}

export async function updateProfile(userId, { name, email }) {
  const existing = await usersRepo.findById(userId);
  if (!existing) {
    throw ApiError.notFound('User profile not found.', 'USER_NOT_FOUND');
  }

  if (email !== undefined) {
    const duplicate = await usersRepo.findByEmailExcludingId(email, userId);
    if (duplicate) {
      throw ApiError.conflict(
        'Another account is already using this email address.',
        'EMAIL_ALREADY_EXISTS'
      );
    }
  }

  return usersRepo.updateProfile(userId, { name, email });
}

export async function changePassword(userId, { current_password: currentPassword, new_password: newPassword }) {
  const userWithHash = await usersRepo.findByIdWithHash(userId);
  if (!userWithHash) {
    throw ApiError.notFound('User account not found.', 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(currentPassword, userWithHash.password_hash);
  if (!matches) {
    throw ApiError.unauthorized('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
  }

  const nextHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await usersRepo.updatePasswordHash(userId, nextHash);

  return { password_updated: true };
}

export async function listUsers(query) {
  const { page, limit, offset, sortBy, sortDir, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['created_at', 'name', 'email', 'role'],
    defaultSortBy: 'created_at',
    defaultSortDir: 'desc',
  });

  let isActive;
  if (query.is_active === 'true' || query.is_active === '1') {
    isActive = true;
  } else if (query.is_active === 'false' || query.is_active === '0') {
    isActive = false;
  }

  const { items, total } = await usersRepo.listUsers({
    limit,
    offset,
    sortBy,
    sortDir,
    search,
    role: query.role,
    isActive,
  });

  return { items, page, limit, total };
}

export async function getUserById(requestingUser, targetUserId) {
  const isSelf = Number(requestingUser.id) === Number(targetUserId);
  const isAdmin = requestingUser.role === 'admin';

  if (!isAdmin && !isSelf) {
    throw ApiError.forbidden(
      'You are not authorized to view this user account.',
      'FORBIDDEN'
    );
  }

  const user = await usersRepo.findById(targetUserId);
  if (!user) {
    throw ApiError.notFound('User account not found.', 'USER_NOT_FOUND');
  }

  return user;
}

export async function updateUserStatus(adminUser, targetUserId, { is_active: isActive }) {
  if (Number(adminUser.id) === Number(targetUserId) && !isActive) {
    throw ApiError.badRequest(
      'Administrators cannot deactivate their own account.',
      'CANNOT_DEACTIVATE_SELF'
    );
  }

  const existing = await usersRepo.findById(targetUserId);
  if (!existing) {
    throw ApiError.notFound('User account not found.', 'USER_NOT_FOUND');
  }

  return usersRepo.updateStatus(targetUserId, isActive);
}
