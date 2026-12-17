import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';
import { generateOpaqueToken, hashToken } from '../src/utils/tokens.js';

const app = createApp();

describe('Phase 1 Foundation — Auth, RBAC, Sessions & Admin API', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);
  });

  it('reports live MongoDB connectivity on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database.status).toBe('connected');
    expect(res.body.data.phase).toMatch(/Phase \d+/);
  });

  it('enforces validation, citizen auto-activation, official pending approval, and admin rejection', async () => {
    const adminAttempt = await request(app).post('/api/auth/register').send({
      name: 'Fake Admin',
      email: 'fakeadmin@nigrani.local',
      password: 'Password123',
      role: 'admin',
    });
    expect(adminAttempt.status).toBe(400);
    expect(adminAttempt.body.success).toBe(false);

    const missingDeptOfficial = await request(app).post('/api/auth/register').send({
      name: 'Field Engineer',
      email: 'eng@nigrani.local',
      password: 'Password123',
      role: 'official',
    });
    expect(missingDeptOfficial.status).toBe(400);
    expect(missingDeptOfficial.body.error.code).toBe('DEPARTMENT_REQUIRED');

    const officialReg = await request(app).post('/api/auth/register').send({
      name: 'Kavita Official',
      email: 'kavita.official@nigrani.local',
      password: 'Password123',
      role: 'official',
      department: 'Public Works Department',
      designation: 'Assistant Engineer',
      assignedDistricts: ['Jaipur'],
    });
    expect(officialReg.status).toBe(201);
    expect(officialReg.body.data.requiresApproval).toBe(true);
    expect(officialReg.body.data.user.accountStatus).toBe('pending');
    expect(officialReg.body.data.user.passwordHash).toBeUndefined();

    const pendingLogin = await request(app).post('/api/auth/login').send({
      email: 'kavita.official@nigrani.local',
      password: 'Password123',
    });
    expect(pendingLogin.status).toBe(403);
    expect(pendingLogin.body.error.code).toBe('ACCOUNT_PENDING_APPROVAL');

    const citizenReg = await request(app).post('/api/auth/register').send({
      name: 'Ramesh Citizen',
      email: 'ramesh@nigrani.local',
      password: 'Password123',
      role: 'citizen',
    });
    expect(citizenReg.status).toBe(201);
    expect(citizenReg.body.data.requiresApproval).toBe(false);
    expect(citizenReg.body.data.accessToken).toBeTruthy();
    expect(citizenReg.headers['set-cookie']).toBeDefined();

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Ramesh Clone',
      email: 'ramesh@nigrani.local',
      password: 'Password123',
      role: 'citizen',
    });
    expect(duplicate.status).toBe(409);
  });

  it('rotates refresh tokens and revokes token family on replay attack', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Session User',
      email: 'session@nigrani.local',
      password: 'Password123',
      role: 'citizen',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'session@nigrani.local',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    const initialCookies = loginRes.headers['set-cookie'];

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', initialCookies);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    const rotatedCookies = refreshRes.headers['set-cookie'];
    expect(rotatedCookies).toBeDefined();

    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', initialCookies);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    const blockedAfterReplay = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', rotatedCookies);
    expect(blockedAfterReplay.status).toBe(401);
  });

  it('supports profile update, password change, session revocation, and password reset', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Profile User',
      email: 'profile@nigrani.local',
      password: 'Password123',
      role: 'citizen',
    });
    const token = reg.body.data.accessToken;
    const cookies = reg.headers['set-cookie'];

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('profile@nigrani.local');

    const updateRes = await request(app)
      .put('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Profile User Updated', phone: '+91-9876543210' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.user.name).toBe('Profile User Updated');

    const sessionsRes = await request(app)
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', cookies);
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions).toHaveLength(1);
    expect(sessionsRes.body.data.sessions[0].isCurrent).toBe(true);

    const changePwRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' });
    expect(changePwRes.status).toBe(200);

    const resetToken = generateOpaqueToken(24);
    await User.updateOne(
      { email: 'profile@nigrani.local' },
      {
        $set: {
          passwordResetTokenHash: hashToken(resetToken),
          passwordResetExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      }
    );

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      newPassword: 'ResetPassword789',
    });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'profile@nigrani.local',
      password: 'ResetPassword789',
    });
    expect(loginNew.status).toBe(200);

    const activityRes = await request(app)
      .get('/api/auth/activity')
      .set('Authorization', `Bearer ${loginNew.body.data.accessToken}`);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.data.logs.length).toBeGreaterThanOrEqual(3);
  });

  it('enforces backend RBAC and admin approval/suspension workflow', async () => {
    const adminPasswordHash = await bcrypt.hash('AdminPass123', 10);
    await User.create({
      name: 'Chief Admin',
      email: 'admin@nigrani.local',
      passwordHash: adminPasswordHash,
      role: 'admin',
      department: 'Vigilance Cell',
      accountStatus: 'active',
      emailVerified: true,
    });

    const citizenReg = await request(app).post('/api/auth/register').send({
      name: 'Citizen Probe',
      email: 'citizen@nigrani.local',
      password: 'Password123',
      role: 'citizen',
    });
    const citizenToken = citizenReg.body.data.accessToken;

    const forbiddenAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(forbiddenAdmin.status).toBe(403);
    expect(forbiddenAdmin.body.error.code).toBe('FORBIDDEN');

    const officialReg = await request(app).post('/api/auth/register').send({
      name: 'Pending Engineer',
      email: 'pending@nigrani.local',
      password: 'Password123',
      role: 'official',
      department: 'PWD',
    });
    const pendingUserId = officialReg.body.data.user._id;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@nigrani.local',
      password: 'AdminPass123',
    });
    const adminToken = adminLogin.body.data.accessToken;

    const approveRes = await request(app)
      .patch(`/api/admin/users/${pendingUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        accountStatus: 'active',
        approvalNote: 'Verified department credentials',
        assignedDistricts: ['Jaipur'],
        assignedPanchayats: ['Bassi'],
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.user.accountStatus).toBe('active');
    expect(approveRes.body.data.user.assignedPanchayats).toEqual(['Bassi']);

    const officialLogin = await request(app).post('/api/auth/login').send({
      email: 'pending@nigrani.local',
      password: 'Password123',
    });
    expect(officialLogin.status).toBe(200);
    const officialToken = officialLogin.body.data.accessToken;

    const suspendRes = await request(app)
      .patch(`/api/admin/users/${pendingUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ accountStatus: 'suspended', approvalNote: 'Audit review hold' });
    expect(suspendRes.status).toBe(200);

    const blockedAfterSuspend = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${officialToken}`);
    expect(blockedAfterSuspend.status).toBe(403);
    expect(blockedAfterSuspend.body.error.code).toBe('ACCOUNT_INACTIVE');

    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.counts.totalUsers).toBe(3);
    expect(adminDash.body.data.counts.suspendedUsers).toBe(1);

    const logsRes = await request(app)
      .get('/api/admin/activity-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs.length).toBeGreaterThan(0);
  });

  it('reports auth capabilities, blocks OTP delivery cleanly without Resend key, and creates judge demo accounts', async () => {
    const cfgRes = await request(app).get('/api/auth/config');
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.otpEnabled).toBe(false);

    const otpReq = await request(app).post('/api/auth/otp/request').send({
      email: 'new.citizen@nigrani.local',
      purpose: 'register',
    });
    expect(otpReq.status).toBe(503);
    expect(otpReq.body.error.code).toBe('EMAIL_PROVIDER_NOT_CONFIGURED');

    const adminPasswordHash = await bcrypt.hash('AdminPass123', 10);
    await User.create({
      name: 'Chief Admin',
      email: 'admin2@nigrani.local',
      passwordHash: adminPasswordHash,
      role: 'admin',
      department: 'Vigilance',
      accountStatus: 'active',
      emailVerified: true,
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin2@nigrani.local',
      password: 'AdminPass123',
    });
    const adminToken = adminLogin.body.data.accessToken;

    const createDemo = await request(app)
      .post('/api/admin/demo-users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Judge Reviewer',
        role: 'auditor',
        department: 'Local Fund Audit',
        district: 'Jaipur',
      });
    expect(createDemo.status).toBe(201);
    expect(createDemo.body.data.demoAccessId).toMatch(/^JUDGE-AUD-[0-9A-F]{6}$/);

    const listDemo = await request(app)
      .get('/api/admin/demo-users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listDemo.status).toBe(200);
    expect(listDemo.body.data.users).toHaveLength(1);
  });
});
