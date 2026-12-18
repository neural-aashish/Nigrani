import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { Budget } from '../src/models/Budget.js';
import { Counter } from '../src/models/Counter.js';
import { Panchayat } from '../src/models/Panchayat.js';
import { Project } from '../src/models/Project.js';
import { SiteDnaInspection } from '../src/models/SiteDnaInspection.js';
import { SiteDnaProfile } from '../src/models/SiteDnaProfile.js';
import { User } from '../src/models/User.js';
import { readSiteDnaAssetAsDataUrl } from '../src/services/sitedna.service.js';

const app = createApp();

async function createAndLoginUser({ name, email, role, department = 'Site Engineering' }) {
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

describe('Nigrani SiteDNA — Visual Fingerprint, Active Proof & Change Intelligence', () => {
  let official;
  let auditor;
  let citizen;

  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({ email: { $regex: /@test\.sitedna\.local$/i } }),
      Project.deleteMany({ projectId: { $regex: /^NGR-SDNA-TEST-/ } }),
      Budget.deleteMany({}),
      Panchayat.deleteMany({ name: 'Test SiteDNA Gram' }),
      SiteDnaProfile.deleteMany({ projectId: { $regex: /^NGR-SDNA-TEST-/ } }),
      SiteDnaInspection.deleteMany({ projectId: { $regex: /^NGR-SDNA-TEST-/ } }),
      ActivityLog.deleteMany({ 'metadata.projectId': { $regex: /^NGR-SDNA-TEST-/ } }),
      Counter.deleteMany({ _id: { $regex: /^SDNA_TEST_/ } }),
    ]);

    official = await createAndLoginUser({
      name: 'Official Tester',
      email: 'official@test.sitedna.local',
      role: 'official',
    });
    auditor = await createAndLoginUser({
      name: 'Auditor Tester',
      email: 'auditor@test.sitedna.local',
      role: 'auditor',
    });
    citizen = await createAndLoginUser({
      name: 'Citizen Tester',
      email: 'citizen@test.sitedna.local',
      role: 'citizen',
    });

    await Project.create({
      projectId: 'NGR-SDNA-TEST-01',
      name: 'Village Road A Concrete Approach',
      description: 'Rural approach road widening with side drainage.',
      category: 'Roads and bridges',
      department: 'Public Works Department',
      state: 'Rajasthan',
      district: 'Jaipur',
      block: 'Bassi',
      gramPanchayat: 'Bassi',
      village: 'Bassi',
      exactLocation: 'Bassi East Junction to Canal Culvert',
      location: { type: 'Point', coordinates: [76.0482, 26.8321] },
      contractorName: 'Jaipur Civil Builders',
      sanctionedBudget: 2000000,
      fundsReleased: 1600000,
      reportedExpenditure: 1200000,
      physicalProgress: 20,
      startDate: new Date('2026-01-01'),
      expectedCompletionDate: new Date('2026-12-31'),
      status: 'In Progress',
      createdBy: official.user._id,
    });
  });

  it('enforces RBAC across baseline, challenge, capture submission, and auditor review', async () => {
    const janImg = readSiteDnaAssetAsDataUrl('sat-tank-incomplete.jpg');
    expect(janImg).toBeTruthy();

    // Citizen cannot establish baseline or generate Active Proof challenge
    const citizenBase = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/baseline')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({ imagesBase64: [janImg] });
    expect(citizenBase.status).toBe(403);

    const citizenChallenge = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/challenge')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({});
    expect(citizenChallenge.status).toBe(403);

    // Unauthenticated user CAN inspect public project SiteDNA overview and dossier
    const pubOverview = await request(app).get('/api/site-dna');
    expect(pubOverview.status).toBe(200);
    expect(pubOverview.body.data.projects.some((p) => p.projectId === 'NGR-SDNA-TEST-01')).toBe(true);
  });

  it('creates baseline, runs Active Proof pan challenges, flags Feb->Mar discrepancy, and records auditor review', async () => {
    const janImg = readSiteDnaAssetAsDataUrl('sat-tank-incomplete.jpg');
    const febImg = readSiteDnaAssetAsDataUrl('field-tank-staging.jpg');
    const marImg = readSiteDnaAssetAsDataUrl('field-tank-mar-claim.jpg');

    // 1. Official establishes SiteDNA baseline
    const baseRes = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/baseline')
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        imagesBase64: [janImg],
        landmarksHint: ['East Panchayat corner pillar', 'Graded corridor edge'],
        latitude: 26.8321,
        longitude: 76.0482,
      });
    expect(baseRes.status).toBe(201);
    expect(baseRes.body.data.baseline.siteDnaId).toBe('SDNA-NGR-SDNA-TEST-01');

    // 2. Official generates Active Proof challenge
    const chRes = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/challenge')
      .set('Authorization', `Bearer ${official.token}`)
      .send({});
    expect(chRes.status).toBe(200);
    const challenge = chRes.body.data.challenge;
    expect(challenge.steps.length).toBeGreaterThanOrEqual(3);

    // 3. Submit Jan (20%), Feb (60%, pan motion across jan -> feb frames), Mar (90%, identical minimal-change claim)
    const janRes = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/inspections')
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        inspectionLabel: 'January Inspection',
        stage: 'Before',
        reportedProgress: 20,
        challengeId: challenge.challengeId,
        promptText: challenge.promptText,
        framesBase64: [janImg],
        claimedLat: 26.8321,
        claimedLng: 76.0482,
      });
    expect(janRes.status).toBe(201);

    const febRes = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/inspections')
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        inspectionLabel: 'February Inspection',
        stage: 'During',
        reportedProgress: 60,
        challengeId: challenge.challengeId,
        framesBase64: [janImg, febImg],
        claimedLat: 26.83212,
        claimedLng: 76.04822,
      });
    expect(febRes.status).toBe(201);
    expect(febRes.body.data.inspection.aiReport.panDetected).toBe(true);

    const marRes = await request(app)
      .post('/api/site-dna/project/NGR-SDNA-TEST-01/inspections')
      .set('Authorization', `Bearer ${official.token}`)
      .send({
        inspectionLabel: 'March Inspection',
        stage: 'During',
        reportedProgress: 90,
        challengeId: challenge.challengeId,
        framesBase64: [marImg],
        claimedLat: 26.83212,
        claimedLng: 76.04822,
      });
    expect(marRes.status).toBe(201);
    const marInspection = marRes.body.data.inspection;

    // 4. Longitudinal SiteDNA dashboard detects Feb -> Mar discrepancy (+30 pp claim, tiny visual change)
    const dossierRes = await request(app)
      .get('/api/site-dna/project/NGR-SDNA-TEST-01')
      .set('Authorization', `Bearer ${auditor.token}`);
    expect(dossierRes.status).toBe(200);
    const dossier = dossierRes.body.data;
    expect(dossier.inspections.length).toBe(3);
    expect(dossier.changeIntelligence.discrepancyCount).toBeGreaterThanOrEqual(1);
    expect(dossier.summary.overallReliability).toBe('Discrepancy Flagged');

    // 5. Official cannot submit Auditor sign-off (403); Auditor marks Flagged cleanly (200)
    const officialReview = await request(app)
      .patch(`/api/site-dna/inspections/${marInspection.inspectionId}/review`)
      .set('Authorization', `Bearer ${official.token}`)
      .send({ status: 'Verified', note: 'Attempted self approval' });
    expect(officialReview.status).toBe(403);

    const auditorReview = await request(app)
      .patch(`/api/site-dna/inspections/${marInspection.inspectionId}/review`)
      .set('Authorization', `Bearer ${auditor.token}`)
      .send({ status: 'Flagged', note: 'Physical site inspection ordered for 60%->90% claim.' });
    expect(auditorReview.status).toBe(200);
    expect(auditorReview.body.data.inspection.auditorDecision.status).toBe('Flagged');
  });
});
