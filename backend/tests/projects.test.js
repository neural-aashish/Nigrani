import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { Budget } from '../src/models/Budget.js';
import { Contractor } from '../src/models/Contractor.js';
import { Counter } from '../src/models/Counter.js';
import { Panchayat } from '../src/models/Panchayat.js';
import { Project } from '../src/models/Project.js';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';

const app = createApp();

async function createAndLoginUser({ name, email, role, department = 'PWD' }) {
  const password = 'Password123';
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    department,
    accountStatus: 'active',
    emailVerified: true,
  });

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  return { user, token: loginRes.body.data.accessToken };
}

describe('Phase 2 — Project Registration, Budgets & Status Lifecycle', () => {
  let official;
  let otherOfficial;
  let auditor;
  let admin;
  let citizen;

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
      Project.deleteMany({}),
      Budget.deleteMany({}),
      Contractor.deleteMany({}),
      Panchayat.deleteMany({}),
      Counter.deleteMany({}),
    ]);

    official = await createAndLoginUser({
      name: 'Official One',
      email: 'off1@nigrani.local',
      role: 'official',
    });
    otherOfficial = await createAndLoginUser({
      name: 'Official Two',
      email: 'off2@nigrani.local',
      role: 'official',
    });
    auditor = await createAndLoginUser({
      name: 'Auditor One',
      email: 'aud1@nigrani.local',
      role: 'auditor',
      department: 'Local Fund Audit',
    });
    admin = await createAndLoginUser({
      name: 'Admin One',
      email: 'adm1@nigrani.local',
      role: 'admin',
      department: 'Vigilance',
    });
    citizen = await createAndLoginUser({
      name: 'Citizen One',
      email: 'cit1@nigrani.local',
      role: 'citizen',
      department: '',
    });
  });

  const basePayload = {
    name: 'Bassi Link Road Widening',
    description: 'Construction of 1.5km cement concrete link road with stone masonry drainage.',
    category: 'Roads and bridges',
    department: 'Public Works Department (PWD)',
    state: 'Rajasthan',
    district: 'Jaipur',
    block: 'Bassi',
    gramPanchayat: 'Bassi',
    village: 'Kheri',
    exactLocation: 'Kheri School Junction',
    latitude: 26.8321,
    longitude: 76.0482,
    contractorName: 'Marwar Civil Infra',
    contractorDetails: {
      registrationNumber: 'RJ-PWD-44102',
      contactPerson: 'Suresh',
      phone: '9876543210',
    },
    sanctionedBudget: 2000000,
    fundsReleased: 500000,
    reportedExpenditure: 200000,
    physicalProgress: 10,
    startDate: '2026-04-01',
    expectedCompletionDate: '2026-12-30',
    initialStatus: 'Draft',
  };

  it('registers projects with unique ID, budget ledger, and enforces draft visibility & RBAC', async () => {
    const citizenForbidden = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send(basePayload);
    expect(citizenForbidden.status).toBe(403);

    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${official.token}`)
      .send(basePayload);
    expect(createRes.status).toBe(201);
    const created = createRes.body.data.project;
    expect(created.projectId).toMatch(/^NGR-RA-\d{4}-0001$/);
    expect(created.metrics.budgetUtilizationPct).toBe(10);
    expect(created.metrics.remainingBudget).toBe(1800000);
    expect(createRes.body.data.budget.tranches).toHaveLength(1);

    // Public cannot see Draft projects
    const publicList = await request(app).get('/api/projects');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.projects).toHaveLength(0);

    const citizenDraftDetail = await request(app)
      .get(`/api/projects/${created.projectId}`)
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(citizenDraftDetail.status).toBe(403);

    // Creator official sees Draft
    const ownerList = await request(app)
      .get('/api/projects?mine=true')
      .set('Authorization', `Bearer ${official.token}`);
    expect(ownerList.body.data.projects).toHaveLength(1);

    // Other official cannot edit someone else's project
    const otherEdit = await request(app)
      .put(`/api/projects/${created._id}`)
      .set('Authorization', `Bearer ${otherOfficial.token}`)
      .send({ name: 'Hijacked Road Name' });
    expect(otherEdit.status).toBe(403);
  });

  it('enforces the role-based status lifecycle and records timeline history', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${official.token}`)
      .send(basePayload);
    const id = createRes.body.data.project._id;

    // Draft -> Submitted (Official)
    const submitRes = await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({ toStatus: 'Submitted', reason: 'Ready for departmental approval' });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.project.status).toBe('Submitted');

    // Official cannot self-approve Submitted -> Approved
    const selfApprove = await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({ toStatus: 'Approved', reason: 'Self approving' });
    expect(selfApprove.status).toBe(403);

    // Admin approves Submitted -> Approved
    const approveRes = await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ toStatus: 'Approved', reason: 'Sanction verified' });
    expect(approveRes.status).toBe(200);

    // Official moves Approved -> In Progress -> Pending Verification
    await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({ toStatus: 'In Progress', reason: 'Work commenced', physicalProgress: 45 });

    await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({ toStatus: 'Pending Verification', reason: 'Work finished', physicalProgress: 100 });

    // Official CANNOT mark Completed
    const officialComplete = await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({ toStatus: 'Completed', reason: 'Marking complete myself', physicalProgress: 100 });
    expect(officialComplete.status).toBe(403);

    // Auditor rejects completion if physicalProgress < 100
    const incompleteAudit = await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${auditor.token}`)
      .send({ toStatus: 'Completed', reason: 'Trying below 100', physicalProgress: 80 });
    expect(incompleteAudit.status).toBe(400);

    // Auditor marks Completed with 100% progress
    const auditComplete = await request(app)
      .patch(`/api/projects/${id}/status`)
      .set('Authorization', `Bearer ${auditor.token}`)
      .send({ toStatus: 'Completed', reason: 'Verified on site', physicalProgress: 100 });
    expect(auditComplete.status).toBe(200);
    expect(auditComplete.body.data.project.actualCompletionDate).toBeTruthy();

    // Public can now browse this completed project without auth
    const publicDetail = await request(app).get(`/api/projects/${createRes.body.data.project.projectId}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data.project.status).toBe('Completed');

    const timelineRes = await request(app).get(`/api/projects/${id}/timeline`);
    expect(timelineRes.status).toBe(200);
    expect(timelineRes.body.data.events.length).toBeGreaterThanOrEqual(5);
  });

  it('tracks budget tranches, revisions, safe math, auditor assignment, and dashboard aggregates', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        ...basePayload,
        sanctionedBudget: 0,
        fundsReleased: 0,
        reportedExpenditure: 0,
        initialStatus: 'Submitted',
      });
    const id = createRes.body.data.project._id;

    // Zero-safe statistics check
    const zeroStats = await request(app).get(`/api/projects/${id}/statistics`);
    expect(zeroStats.status).toBe(200);
    expect(zeroStats.body.data.metrics.budgetUtilizationPct).toBe(0);
    expect(zeroStats.body.data.metrics.fundReleaseUtilizationPct).toBe(0);

    // Revise sanctioned budget
    const budgetRev = await request(app)
      .put(`/api/projects/${id}/budget`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        sanctionedAmount: 1000000,
        reportedExpenditure: 400000,
        reason: 'Sanction order SO-2026-88 uploaded',
      });
    expect(budgetRev.status).toBe(200);
    expect(budgetRev.body.data.metrics.budgetUtilizationPct).toBe(40);
    expect(budgetRev.body.data.metrics.remainingBudget).toBe(600000);

    // Release tranche
    const trancheRes = await request(app)
      .post(`/api/projects/${id}/budget/tranches`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        amount: 600000,
        releaseDate: '2026-05-15',
        referenceNumber: 'TR-RJ-002',
        remarks: 'Second milestone installment',
      });
    expect(trancheRes.status).toBe(201);
    expect(trancheRes.body.data.budget.releasedAmount).toBe(600000);
    expect(trancheRes.body.data.budget.tranches).toHaveLength(1);

    // Assign auditor
    const assignRes = await request(app)
      .patch(`/api/projects/${id}/assign-auditor`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ auditorId: auditor.user._id.toString() });
    expect(assignRes.status).toBe(200);

    // Admin dashboard aggregates live project & budget metrics
    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.projectSummary.totalProjects).toBe(1);
    expect(adminDash.body.data.projectSummary.totalSanctionedBudget).toBe(1000000);
    expect(adminDash.body.data.projectSummary.totalReportedExpenditure).toBe(400000);

    // Panchayats & Contractors endpoints
    const pRes = await request(app)
      .post('/api/panchayats')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Phagi', block: 'Phagi', district: 'Jaipur', state: 'Rajasthan', population: 4200 });
    expect(pRes.status).toBe(201);

    const cRes = await request(app)
      .post('/api/contractors')
      .set('Authorization', `Bearer ${official.token}`)
      .send({ name: 'Amber Constructions', registrationNumber: 'RJ-CONT-909' });
    expect(cRes.status).toBe(201);
  });
});
