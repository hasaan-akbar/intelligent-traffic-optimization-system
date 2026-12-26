import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const { createApp } = await import('../src/app.js');
const { closePool, getPool } = await import('../src/config/database.js');
const { signAccessToken } = await import('../src/modules/auth/auth.service.js');

const app = createApp({ enableRateLimit: false });
const runTag = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const adminEmail = `${runTag}_admin@itsos-test.edu`;
const user1Email = `${runTag}_user1@itsos-test.edu`;
const user2Email = `${runTag}_user2@itsos-test.edu`;
const updatedUser1Email = `${runTag}_user1_updated@itsos-test.edu`;
const cleanupEmails = [adminEmail, user1Email, user2Email, updatedUser1Email];

describe('Stage 7.4 — User Management & RBAC API (/api/users)', () => {
  let adminUser;
  let adminToken;
  let user1;
  let user1Token;
  let user2;

  beforeAll(async () => {
    const hash = await bcrypt.hash('InitialPass1!', 10);
    const pool = getPool();

    const [aRes] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)",
      ['Test Admin', adminEmail, hash]
    );
    adminUser = { id: aRes.insertId, email: adminEmail, role: 'admin' };
    adminToken = signAccessToken(adminUser).token;

    const [u1Res] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'registered_user', 1)",
      ['Test User One', user1Email, hash]
    );
    user1 = { id: u1Res.insertId, email: user1Email, role: 'registered_user' };
    user1Token = signAccessToken(user1).token;

    const [u2Res] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'researcher', 1)",
      ['Test Researcher Two', user2Email, hash]
    );
    user2 = { id: u2Res.insertId, email: user2Email, role: 'researcher' };
  });

  afterAll(async () => {
    await getPool().query('DELETE FROM users WHERE email IN (?)', [cleanupEmails]);
    await closePool();
  });

  it('GET /api/users/profile — retrieves own profile without password_hash', async () => {
    const res = await request(app)
      .get('/api/users/profile')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(user1.id);
    expect(res.body.data.name).toBe('Test User One');
    expect(res.body.data).not.toHaveProperty('password_hash');
  });

  it('PATCH /api/users/profile — updates allowed profile fields and blocks privilege escalation', async () => {
    // Attempt privilege escalation via role/is_active
    const escalationRes = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ name: 'Escalated', role: 'admin', is_active: false });

    expect(escalationRes.status).toBe(400);
    expect(escalationRes.body.error_code).toBe('VALIDATION_ERROR');

    // Valid profile update
    const okRes = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ name: 'Updated User One', email: updatedUser1Email });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.name).toBe('Updated User One');
    expect(okRes.body.data.email).toBe(updatedUser1Email);
    expect(okRes.body.data.role).toBe('registered_user');
    expect(okRes.body.data).not.toHaveProperty('password_hash');
  });

  it('PATCH /api/users/change-password — rejects wrong current password and updates hash on valid request', async () => {
    const badRes = await request(app)
      .patch('/api/users/change-password')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ current_password: 'WrongPassword1!', new_password: 'NewSecurePass2!' });

    expect(badRes.status).toBe(401);
    expect(badRes.body.error_code).toBe('INVALID_CURRENT_PASSWORD');

    const okRes = await request(app)
      .patch('/api/users/change-password')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ current_password: 'InitialPass1!', new_password: 'NewSecurePass2!' });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.password_updated).toBe(true);

    // Verify new password works on login and old password fails
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: updatedUser1Email,
      password: 'InitialPass1!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: updatedUser1Email,
      password: 'NewSecurePass2!',
    });
    expect(newLogin.status).toBe(200);
  });

  it('RBAC — blocks normal user from admin list, admin status toggle, and other users details', async () => {
    const listRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(listRes.status).toBe(403);
    expect(listRes.body.error_code).toBe('FORBIDDEN');

    const otherRes = await request(app)
      .get(`/api/users/${user2.id}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(otherRes.status).toBe(403);

    const statusRes = await request(app)
      .patch(`/api/users/${user2.id}/status`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ is_active: false });
    expect(statusRes.status).toBe(403);

    // Self GET /api/users/:id IS allowed
    const selfRes = await request(app)
      .get(`/api/users/${user1.id}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(selfRes.status).toBe(200);
    expect(selfRes.body.data.id).toBe(user1.id);
  });

  it('GET /api/users — admin lists paginated, searchable, role-filtered users without password_hash', async () => {
    const res = await request(app)
      .get(`/api/users?page=1&limit=2&search=${encodeURIComponent(runTag)}&sort_by=name&sort_dir=asc`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBe(2);
    expect(res.body.data.pagination.total).toBe(3);
    expect(res.body.data.pagination.total_pages).toBe(2);
    for (const item of res.body.data.items) {
      expect(item).not.toHaveProperty('password_hash');
    }

    const roleRes = await request(app)
      .get(`/api/users?search=${encodeURIComponent(runTag)}&role=researcher`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(roleRes.status).toBe(200);
    expect(roleRes.body.data.items.length).toBe(1);
    expect(roleRes.body.data.items[0].id).toBe(user2.id);

    const invalidQuery = await request(app)
      .get('/api/users?role=superadmin')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidQuery.status).toBe(400);
    expect(invalidQuery.body.error_code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/users/:id/status — admin deactivates/reactivates user and cannot deactivate self', async () => {
    const selfDeactivate = await request(app)
      .patch(`/api/users/${adminUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: false });
    expect(selfDeactivate.status).toBe(400);
    expect(selfDeactivate.body.error_code).toBe('CANNOT_DEACTIVATE_SELF');

    // Deactivate user1
    const disableRes = await request(app)
      .patch(`/api/users/${user1.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: false });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.is_active).toBe(false);

    // Deactivated user is immediately blocked from protected routes & login
    const blockedMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(blockedMe.status).toBe(403);
    expect(blockedMe.body.error_code).toBe('ACCOUNT_DISABLED');

    const blockedLogin = await request(app).post('/api/auth/login').send({
      email: updatedUser1Email,
      password: 'NewSecurePass2!',
    });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.error_code).toBe('ACCOUNT_DISABLED');

    // Reactivate user1
    const enableRes = await request(app)
      .patch(`/api/users/${user1.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: true });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.data.is_active).toBe(true);

    // Admin can view any user by ID
    const adminViewUser2 = await request(app)
      .get(`/api/users/${user2.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminViewUser2.status).toBe(200);
    expect(adminViewUser2.body.data.id).toBe(user2.id);
  });
});
