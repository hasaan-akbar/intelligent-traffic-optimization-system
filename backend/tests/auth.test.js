import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

const { createApp } = await import('../src/app.js');
const { closePool, getPool } = await import('../src/config/database.js');
const { env } = await import('../src/config/env.js');

const app = createApp({ enableRateLimit: false });
const runTag = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const testEmail = `${runTag}@itsos-test.edu`;
const createdEmails = [testEmail];

describe('Stage 7.4 — Authentication API (/api/auth)', () => {
  let registeredUserId = null;
  let validToken = null;

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await getPool().query('DELETE FROM users WHERE email IN (?)', [createdEmails]);
    }
    await closePool();
  });

  it('POST /api/auth/register — registers a new user, hashes password in DB, and omits password_hash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Dr. Elena Rostova',
      email: testEmail,
      password: 'SecurePassword1!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token_type).toBe('Bearer');
    expect(typeof res.body.data.access_token).toBe('string');
    expect(res.body.data.user.email).toBe(testEmail.toLowerCase());
    expect(res.body.data.user.role).toBe('registered_user');
    expect(res.body.data.user.is_active).toBe(true);
    expect(res.body.data.user).not.toHaveProperty('password_hash');

    registeredUserId = res.body.data.user.id;
    validToken = res.body.data.access_token;

    const [[dbRow]] = await getPool().query('SELECT password_hash FROM users WHERE id = ?', [
      registeredUserId,
    ]);
    expect(dbRow.password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(dbRow.password_hash).not.toContain('SecurePassword1!');
  });

  it('POST /api/auth/register — rejects duplicate email with 409 EMAIL_ALREADY_EXISTS', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: testEmail,
      password: 'AnotherPassword9!',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error_code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('POST /api/auth/register — rejects missing or weak credentials with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'weak',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
    expect(res.body.errors).toHaveProperty('name');
    expect(res.body.errors).toHaveProperty('email');
    expect(res.body.errors).toHaveProperty('password');
  });

  it('POST /api/auth/login — authenticates valid credentials and supports remember flag', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'SecurePassword1!',
      remember: true,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.access_token).toBeTruthy();
    expect(res.body.data.expires_in).toBe(env.JWT_REMEMBER_EXPIRES_IN);
    expect(res.body.data.user).not.toHaveProperty('password_hash');
    validToken = res.body.data.access_token;
  });

  it('POST /api/auth/login — returns identical generic 401 for wrong password and unknown email', async () => {
    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'WrongPassword99!',
    });
    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: `unknown_${runTag}@itsos-test.edu`,
      password: 'WrongPassword99!',
    });

    expect(wrongPassRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(wrongPassRes.body.error_code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmailRes.body.error_code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassRes.body.detail).toBe(unknownEmailRes.body.detail);
  });

  it('POST /api/auth/login — rejects missing credentials with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: testEmail });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/auth/me — returns authenticated user without password_hash', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(registeredUserId);
    expect(res.body.data.email).toBe(testEmail.toLowerCase());
    expect(res.body.data).not.toHaveProperty('password_hash');
  });

  it('GET /api/auth/me — rejects missing token, malformed JWT, and expired JWT', async () => {
    const missingRes = await request(app).get('/api/auth/me');
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.error_code).toBe('UNAUTHORIZED');

    const malformedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(malformedRes.status).toBe(401);
    expect(malformedRes.body.error_code).toBe('INVALID_TOKEN');

    const expiredToken = jwt.sign(
      { sub: registeredUserId, email: testEmail, role: 'registered_user' },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error_code).toBe('TOKEN_EXPIRED');
  });

  it('POST /api/auth/logout — succeeds for authenticated user and rejects unauthenticated call', async () => {
    const unauth = await request(app).post('/api/auth/logout');
    expect(unauth.status).toBe(401);

    const auth = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${validToken}`);
    expect(auth.status).toBe(200);
    expect(auth.body.data.logged_out).toBe(true);
  });
});
