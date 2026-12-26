import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import * as authRepo from './auth.repository.js';

export const BCRYPT_ROUNDS = 12;

// Constant dummy hash used to keep login timing consistent when email is not found
const DUMMY_PASSWORD_HASH =
  '$2a$12$C6UzMDM.H6dfI/f/IKxGhu6U3dW9M4v4zC0xX7uN0W8xO6J0i7m5C';

export function signAccessToken(user, { remember = false } = {}) {
  const expiresIn = remember ? env.JWT_REMEMBER_EXPIRES_IN : env.JWT_EXPIRES_IN;
  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn,
    }
  );
  return { token, expiresIn };
}

export async function register({ name, email, password }) {
  const existing = await authRepo.findByEmail(email);
  if (existing) {
    throw ApiError.conflict(
      'An account with this email address is already registered.',
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await authRepo.createUser({
    name,
    email,
    passwordHash,
    role: 'registered_user',
  });

  const { token, expiresIn } = signAccessToken(user, { remember: false });

  return {
    user,
    access_token: token,
    token_type: 'Bearer',
    expires_in: expiresIn,
  };
}

export async function login({ email, password, remember = false }) {
  const userWithHash = await authRepo.findByEmailWithHash(email);

  if (!userWithHash) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, userWithHash.password_hash);
  if (!passwordMatches) {
    throw ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (!userWithHash.is_active) {
    throw ApiError.forbidden(
      'Account is deactivated. Contact an administrator.',
      'ACCOUNT_DISABLED'
    );
  }

  const { password_hash: _omitted, ...safeUser } = userWithHash;
  const { token, expiresIn } = signAccessToken(safeUser, { remember });

  return {
    user: safeUser,
    access_token: token,
    token_type: 'Bearer',
    expires_in: expiresIn,
  };
}

export async function getMe(userId) {
  const user = await authRepo.findById(userId);
  if (!user) {
    throw ApiError.notFound('User account not found.', 'USER_NOT_FOUND');
  }
  return user;
}

export async function logout() {
  return { logged_out: true };
}
