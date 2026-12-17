import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { DroneProvider } from '../src/models/DroneProvider.js';
import { DroneRequest } from '../src/models/DroneRequest.js';
import { GeoEvidence } from '../src/models/GeoEvidence.js';
import { OtpChallenge } from '../src/models/OtpChallenge.js';
import { Project } from '../src/models/Project.js';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';

const app = createApp();

describe('Resend OTP, Author/Judge Demo IDs, and Geo-Tagged Satellite Evidence', () => {
  const originalFetch = global.fetch;
  const originalResendKey = env.RESEND_API_KEY;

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
      OtpChallenge.deleteMany({}),
      Project.deleteMany({}),
      GeoEvidence.deleteMany({}),
      DroneProvider.deleteMany({}),
      DroneRequest.deleteMany({}),
    ]);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    env.RESEND_API_KEY = originalResendKey;
    vi.restoreAllMocks();
  });

  it('generates random 6-digit OTP via Resend for registration and sign-in', async () => {
    const sentEmails = [];
    env.RESEND_API_KEY = 're_test_mock_key_12345';
    global.fetch = vi.fn(async (url, options) => {
      if (String(url).includes('api.resend.com/emails')) {
        sentEmails.push(JSON.parse(options.body));
        return new Response(JSON.stringify({ id: 'email_mock_1' }), { status: 200 });
      }
      return originalFetch(url, options);
    });

    const reqRes = await request(app).post('/api/auth/otp/request').send({
      email: 'citizen.otp@nigrani.local',
      purpose: 'register',
    });
    expect(reqRes.status).toBe(200);
    expect(reqRes.body.data.sent).toBe(true);
    expect(sentEmails).toHaveLength(1);

    const codeMatch = sentEmails[0].subject.match(/^(\d{6})/);
    expect(codeMatch).toBeTruthy();
    const regOtp = codeMatch[1];

    const badVerify = await request(app).post('/api/auth/otp/verify').send({
      email: 'citizen.otp@nigrani.local',
      otp: regOtp === '000000' ? '111111' : '000000',
      purpose: 'register',
      registration: {
        name: 'Meera Devi',
        password: 'Password123',
        role: 'citizen',
      },
    });
    expect(badVerify.status).toBe(400);
    expect(badVerify.body.error.code).toBe('OTP_INVALID');

    const okVerify = await request(app).post('/api/auth/otp/verify').send({
      email: 'citizen.otp@nigrani.local',
      otp: regOtp,
      purpose: 'register',
      registration: {
        name: 'Meera Devi',
        password: 'Password123',
        role: 'citizen',
      },
    });
    expect(okVerify.status).toBe(201);
    expect(okVerify.body.data.user.emailVerified).toBe(true);
    expect(okVerify.body.data.accessToken).toBeTruthy();

    // Sign-in OTP should generate a new 6-digit code
    const loginReq = await request(app).post('/api/auth/otp/request').send({
      email: 'citizen.otp@nigrani.local',
      purpose: 'login',
    });
    expect(loginReq.status).toBe(200);
    expect(sentEmails).toHaveLength(2);
    const loginOtp = sentEmails[1].subject.match(/^(\d{6})/)[1];

    const loginVerify = await request(app).post('/api/auth/otp/verify').send({
      email: 'citizen.otp@nigrani.local',
      otp: loginOtp,
      purpose: 'login',
    });
    expect(loginVerify.status).toBe(200);
    expect(loginVerify.body.data.user.email).toBe('citizen.otp@nigrani.local');
  });

  it('supports Author ID sign-in, fake judge user creation, and deletion', async () => {
    const passwordHash = await bcrypt.hash('DemoPass123', 10);
    await User.create({
      name: 'Platform Author',
      email: 'author@nigrani.local',
      passwordHash,
      role: 'admin',
      department: 'Hackathon Studio',
      accountStatus: 'active',
      emailVerified: true,
      isDemoAccount: true,
      demoAccessId: 'AUTHOR-NIGRANI-01',
    });

    const authorLogin = await request(app)
      .post('/api/auth/demo-login')
      .send({ accessId: 'AUTHOR-NIGRANI-01' });
    expect(authorLogin.status).toBe(200);
    const authorToken = authorLogin.body.data.accessToken;

    // Demo admin cannot access real user approvals
    const restricted = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${authorToken}`);
    expect(restricted.status).toBe(403);
    expect(restricted.body.error.code).toBe('DEMO_ADMIN_RESTRICTED');

    // Demo admin can create a fake judge user
    const createJudge = await request(app)
      .post('/api/admin/demo-users')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({
        name: 'Judge Reviewer Auditor',
        role: 'auditor',
        department: 'State Audit Directorate',
        district: 'Jaipur',
        gramPanchayat: 'Bassi',
      });
    expect(createJudge.status).toBe(201);
    const generatedId = createJudge.body.data.demoAccessId;
    expect(generatedId).toMatch(/^JUDGE-AUD-/);

    // Judge signs in directly with the generated ID
    const judgeLogin = await request(app)
      .post('/api/auth/demo-login')
      .send({ accessId: generatedId });
    expect(judgeLogin.status).toBe(200);
    expect(judgeLogin.body.data.user.role).toBe('auditor');
  });

  it('serves satellite and geo-tagged evidence to citizens and enforces auditor review RBAC', async () => {
    const passwordHash = await bcrypt.hash('Pass1234', 10);
    const [official, auditor, citizen] = await Promise.all([
      User.create({
        name: 'Official',
        email: 'off.ev@nigrani.local',
        passwordHash,
        role: 'official',
        department: 'PWD',
        accountStatus: 'active',
      }),
      User.create({
        name: 'Auditor',
        email: 'aud.ev@nigrani.local',
        passwordHash,
        role: 'auditor',
        department: 'Audit',
        accountStatus: 'active',
      }),
      User.create({
        name: 'Citizen',
        email: 'cit.ev@nigrani.local',
        passwordHash,
        role: 'citizen',
        accountStatus: 'active',
      }),
    ]);

    const project = await Project.create({
      projectId: 'NGR-RJ-2026-0099',
      name: 'Bassi Sample Canal',
      description: 'Canal lining and embankment stone masonry.',
      category: 'Water tanks and reservoirs',
      department: 'PHED',
      district: 'Jaipur',
      block: 'Bassi',
      gramPanchayat: 'Bassi',
      village: 'Bassi',
      exactLocation: 'Canal Gate 2',
      location: { type: 'Point', coordinates: [76.05, 26.83] },
      contractorName: 'Jaipur Infra',
      sanctionedBudget: 1200000,
      startDate: new Date('2026-04-01'),
      expectedCompletionDate: new Date('2026-12-30'),
      status: 'In Progress',
      createdBy: official._id,
    });

    const evidence = await GeoEvidence.create({
      project: project._id,
      projectId: project.projectId,
      title: 'Canal satellite pass',
      stage: 'During',
      satellitePass: {
        beforeImageUrl: '/evidence/sat-road-before.jpg',
        afterImageUrl: '/evidence/sat-reservoir.jpg',
      },
      fieldPhoto: {
        imageUrl: '/evidence/field-reservoir-pond.jpg',
        latitude: 26.83004,
        longitude: 76.05003,
        sha256Checksum: 'abcd1234',
        perceptualHash: '1234abcd',
      },
      aiScreening: {
        verdict: 'Verified Match',
        ssimScore: 0.9,
      },
    });

    const citLogin = await request(app).post('/api/auth/login').send({
      email: 'cit.ev@nigrani.local',
      password: 'Pass1234',
    });
    const citToken = citLogin.body.data.accessToken;

    const listRes = await request(app)
      .get('/api/evidence')
      .set('Authorization', `Bearer ${citToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.records).toHaveLength(1);

    // Citizen cannot verify/flag evidence
    const citReview = await request(app)
      .patch(`/api/evidence/${evidence._id}/review`)
      .set('Authorization', `Bearer ${citToken}`)
      .send({ status: 'Verified', note: 'Citizen attempt' });
    expect(citReview.status).toBe(403);

    // Auditor can verify evidence
    const audLogin = await request(app).post('/api/auth/login').send({
      email: 'aud.ev@nigrani.local',
      password: 'Pass1234',
    });
    const audReview = await request(app)
      .patch(`/api/evidence/${evidence._id}/review`)
      .set('Authorization', `Bearer ${audLogin.body.data.accessToken}`)
      .send({ status: 'Verified', note: 'GPS and orthophoto match confirmed.' });
    expect(audReview.status).toBe(200);
    expect(audReview.body.data.evidence.auditorReview.status).toBe('Verified');
  });

  it('screens completed project uploads via AI/fallback and flags duplicate photographs', async () => {
    const hash = await bcrypt.hash('Pass1234', 10);
    const official = await User.create({
      name: 'Official Upload',
      email: 'off.up@nigrani.local',
      passwordHash: hash,
      role: 'official',
      department: 'PWD',
      accountStatus: 'active',
      emailVerified: true,
    });
    const project = await Project.create({
      projectId: 'NGR-RJ-2026-0888',
      name: 'Test Completion Check Road',
      description: 'Verification of completion photograph upload and duplicate detection.',
      category: 'Roads and bridges',
      department: 'PWD',
      district: 'Jaipur',
      block: 'Bassi',
      gramPanchayat: 'Bassi',
      village: 'Bassi',
      exactLocation: 'Main Chowk',
      location: { type: 'Point', coordinates: [76.048, 26.832] },
      contractorName: 'Jaipur Infra',
      sanctionedBudget: 900000,
      startDate: new Date('2026-04-01'),
      expectedCompletionDate: new Date('2026-12-30'),
      status: 'Completed',
      physicalProgress: 100,
      createdBy: official._id,
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'off.up@nigrani.local',
      password: 'Pass1234',
    });
    const token = loginRes.body.data.accessToken;
    const tinyJpgDataUrl =
      'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    const firstUpload = await request(app)
      .post('/api/evidence/verify-upload')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId: project.projectId,
        title: 'Final Completed Surface',
        stage: 'After',
        imageDataUrl: tinyJpgDataUrl,
        latitude: 26.832,
        longitude: 76.048,
      });
    expect(firstUpload.status).toBe(201);
    expect(firstUpload.body.data.evidence.aiScreening.duplicateMatchFound).toBe(false);

    // Re-submit identical image on same/another project -> must flag duplicate
    const dupUpload = await request(app)
      .post('/api/evidence/verify-upload')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId: project.projectId,
        title: 'Duplicate Submission Test',
        stage: 'After',
        imageDataUrl: tinyJpgDataUrl,
        latitude: 26.832,
        longitude: 76.048,
      });
    expect(dupUpload.status).toBe(201);
    expect(dupUpload.body.data.evidence.aiScreening.duplicateMatchFound).toBe(true);
    expect(dupUpload.body.data.evidence.aiScreening.verdict).toBe('Duplicate Detected');
    expect(dupUpload.body.data.evidence.auditorReview.status).toBe('Flagged');

    // Citizen can pre-check a picture for duplicates without saving an evidence record
    await User.create({
      name: 'Citizen Precheck',
      email: 'cit.precheck@nigrani.local',
      passwordHash: hash,
      role: 'citizen',
      accountStatus: 'active',
      emailVerified: true,
    });
    const citLogin = await request(app).post('/api/auth/login').send({
      email: 'cit.precheck@nigrani.local',
      password: 'Pass1234',
    });
    const citToken = citLogin.body.data.accessToken;
    const beforeCount = await GeoEvidence.countDocuments();

    const precheckDup = await request(app)
      .post('/api/evidence/check-duplicate')
      .set('Authorization', `Bearer ${citToken}`)
      .send({
        projectId: project.projectId,
        imageDataUrl: tinyJpgDataUrl,
        latitude: 26.832,
        longitude: 76.048,
      });
    expect(precheckDup.status).toBe(200);
    expect(precheckDup.body.data.aiReport.duplicateMatchFound).toBe(true);
    expect(precheckDup.body.data.aiReport.duplicateMatch.matchedProjectId).toBe(project.projectId);

    const uniquePngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEwDiqAAAmLwQBF7rN2gAAAABJRU5ErkJggg==';
    const precheckUnique = await request(app)
      .post('/api/evidence/check-duplicate')
      .set('Authorization', `Bearer ${citToken}`)
      .send({
        projectId: project.projectId,
        imageDataUrl: uniquePngDataUrl,
        latitude: 26.832,
        longitude: 76.048,
      });
    expect(precheckUnique.status).toBe(200);
    expect(precheckUnique.body.data.aiReport.duplicateMatchFound).toBe(false);

    const afterCount = await GeoEvidence.countDocuments();
    expect(afterCount).toBe(beforeCount);
  });

  it('supports listing drone providers and restricts operator/booking routes to Admin console', async () => {
    const hash = await bcrypt.hash('Pass1234', 10);
    const [adminUser, officialUser] = await Promise.all([
      User.create({
        name: 'Drone Admin',
        email: 'adm.drone@nigrani.local',
        passwordHash: hash,
        role: 'admin',
        department: 'State Audit Directorate',
        accountStatus: 'active',
        emailVerified: true,
      }),
      User.create({
        name: 'Drone Restricted Official',
        email: 'off.drone@nigrani.local',
        passwordHash: hash,
        role: 'official',
        department: 'PWD',
        accountStatus: 'active',
        emailVerified: true,
      }),
    ]);
    await Project.create({
      projectId: 'NGR-RJ-2026-0777',
      name: 'Sikar Canal Drone Audit',
      description: 'Thermal and RTK drone mapping for canal seepage inspection.',
      category: 'Water tanks and reservoirs',
      department: 'WRD',
      district: 'Sikar',
      block: 'Danta Ramgarh',
      gramPanchayat: 'Ramgarh',
      village: 'Ramgarh',
      exactLocation: 'Canal Gate 1',
      location: { type: 'Point', coordinates: [75.17, 27.25] },
      contractorName: 'Shekhawati Works',
      sanctionedBudget: 1500000,
      startDate: new Date('2026-05-01'),
      expectedCompletionDate: new Date('2026-12-30'),
      status: 'In Progress',
      createdBy: officialUser._id,
    });

    const [adminLogin, officialLogin] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: 'adm.drone@nigrani.local',
        password: 'Pass1234',
      }),
      request(app).post('/api/auth/login').send({
        email: 'off.drone@nigrani.local',
        password: 'Pass1234',
      }),
    ]);
    const token = adminLogin.body.data.accessToken;
    const officialToken = officialLogin.body.data.accessToken;

    // Official must be blocked from Admin-only Drone Connect routes
    const offBlocked = await request(app)
      .get('/api/drones/requests')
      .set('Authorization', `Bearer ${officialToken}`);
    expect(offBlocked.status).toBe(403);
    expect(offBlocked.body.error.code).toBe('FORBIDDEN');

    const regRes = await request(app)
      .post('/api/drones')
      .set('Authorization', `Bearer ${token}`)
      .send({
        companyName: 'DesertEye UAV Mapping',
        pilotName: 'Arjun Rathore',
        dgcaUin: 'UAIN-TEST-991',
        equipmentModel: 'DJI Mavic 3 Enterprise RTK',
        districts: ['Sikar', 'Jaipur'],
        capabilities: ['RTK Orthophoto', 'Thermal Seepage'],
        dailyRateInr: 11000,
        contactPhone: '+91 98290 11223',
        contactEmail: 'pilot@deserteye.example.in',
      });
    expect(regRes.status).toBe(201);
    const providerId = regRes.body.data.provider.providerId;

    const listRes = await request(app).get('/api/drones?district=Sikar');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.providers.some((p) => p.providerId === providerId)).toBe(true);

    const bookRes = await request(app)
      .post('/api/drones/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId,
        projectId: 'NGR-RJ-2026-0777',
        surveyStage: 'After',
        preferredDate: '2026-12-28',
        deliverables: ['RTK Orthophoto', 'Thermal Seepage'],
        siteAreaHectares: 5,
        notes: 'Check embankment thermal seepage before final bill release.',
      });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.request.estimatedFeeInr).toBe(11000);

    // Citizen cannot access or book drone dispatch requests
    await User.create({
      name: 'Citizen Restricted Drone',
      email: 'cit.drone@nigrani.local',
      passwordHash: hash,
      role: 'citizen',
      accountStatus: 'active',
      emailVerified: true,
    });
    const citLogin = await request(app).post('/api/auth/login').send({
      email: 'cit.drone@nigrani.local',
      password: 'Pass1234',
    });
    const citToken = citLogin.body.data.accessToken;
    const citDroneReq = await request(app)
      .get('/api/drones/requests')
      .set('Authorization', `Bearer ${citToken}`);
    expect(citDroneReq.status).toBe(403);
    expect(citDroneReq.body.error.code).toBe('FORBIDDEN');
  });

  it('executes full 5-stage workflow: Register -> Capture Docs -> AI Verify -> Risk Audit -> Complaints & Clarifications Act', async () => {
    const hash = await bcrypt.hash('Pass1234', 10);
    const [official, auditor, citizen] = await Promise.all([
      User.create({
        name: 'Stage Official',
        email: 'stage.off@nigrani.local',
        passwordHash: hash,
        role: 'official',
        department: 'PWD',
        accountStatus: 'active',
        emailVerified: true,
      }),
      User.create({
        name: 'Stage Auditor',
        email: 'stage.aud@nigrani.local',
        passwordHash: hash,
        role: 'auditor',
        department: 'Audit',
        accountStatus: 'active',
        emailVerified: true,
      }),
      User.create({
        name: 'Stage Citizen',
        email: 'stage.cit@nigrani.local',
        passwordHash: hash,
        role: 'citizen',
        accountStatus: 'active',
        emailVerified: true,
      }),
    ]);

    const offLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'stage.off@nigrani.local', password: 'Pass1234' });
    const audLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'stage.aud@nigrani.local', password: 'Pass1234' });
    const citLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'stage.cit@nigrani.local', password: 'Pass1234' });

    const offToken = offLogin.body.data.accessToken;
    const audToken = audLogin.body.data.accessToken;
    const citToken = citLogin.body.data.accessToken;

    // Stage 1: REGISTER project with high spend vs low progress (triggers Stage 4 financial rule)
    const regRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${offToken}`)
      .send({
        name: 'Chomu Ward 2 Drain Reconstruction',
        description: 'Covered cement concrete drain reconstruction with safety slabs.',
        category: 'Drainage and sanitation',
        department: 'Panchayati Raj',
        state: 'Rajasthan',
        district: 'Jaipur',
        block: 'Chomu',
        gramPanchayat: 'Chomu',
        village: 'Chomu',
        exactLocation: 'Main Mandi Junction',
        latitude: 27.162,
        longitude: 75.721,
        contractorName: 'Jaipur Builders',
        sanctionedBudget: 1000000,
        fundsReleased: 900000,
        reportedExpenditure: 850000,
        physicalProgress: 30,
        startDate: '2026-04-01',
        expectedCompletionDate: '2026-12-30',
        initialStatus: 'Submitted',
      });
    expect(regRes.status).toBe(201);
    const projectId = regRes.body.data.project.projectId;

    // Stage 2: CAPTURE supporting document + geo-tagged photo
    const docRes = await request(app)
      .post(`/api/projects/${projectId}/documents`)
      .set('Authorization', `Bearer ${offToken}`)
      .send({
        title: 'Running Bill MB-12',
        documentType: 'Measurement Book',
        referenceNumber: 'MB-12-CHM',
        latitude: 27.1621,
        longitude: 75.7211,
      });
    expect(docRes.status).toBe(201);
    expect(docRes.body.data.supportingDocuments).toHaveLength(1);

    const samplePng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEwDiqAAAmLwQBF7rN2gAAAABJRU5ErkJggg==';
    const capPhoto = await request(app)
      .post('/api/evidence/verify-upload')
      .set('Authorization', `Bearer ${offToken}`)
      .send({
        projectId,
        title: 'Ground Trench Progress Photo',
        stage: 'After',
        imageDataUrl: samplePng,
        latitude: 27.162,
        longitude: 75.721,
      });
    expect(capPhoto.status).toBe(201);

    // Stage 3 & 4: Project GET computes Risk Score & Rule Triggers; Citizen submits Complaint
    const citCmp = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${citToken}`)
      .send({
        projectId,
        category: 'Overbilling / Fund Irregularity',
        description: '85% funds reported spent while excavation covers barely one-third of lane.',
      });
    expect(citCmp.status).toBe(201);
    const complaintId = citCmp.body.data.complaint.complaintId;

    const detailRes = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${audToken}`);
    expect(detailRes.status).toBe(200);
    const risk = detailRes.body.data.project.riskAssessment;
    expect(risk.riskScore).toBeGreaterThanOrEqual(50);
    expect(risk.needsInspection).toBe(true);
    expect(risk.rules.some((r) => r.code === 'FIN_PROGRESS_SEVERE_GAP')).toBe(true);
    expect(risk.rules.some((r) => r.code === 'CIT_OPEN_COMPLAINTS')).toBe(true);

    // Auditor Dashboard surfaces project in Priority Inspection Queue
    const dashRes = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${audToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.highRiskQueue.some((item) => item.projectId === projectId)).toBe(true);

    // Stage 5: ACT — Auditor flags & requests clarification -> Official responds -> Auditor resolves both
    const actRes = await request(app)
      .post('/api/audit-actions')
      .set('Authorization', `Bearer ${audToken}`)
      .send({
        projectId,
        actionType: 'Clarification Requested',
        summary: 'Explain high spend relative to 30% physical completion',
        details: 'Submit updated MB measurement sheet before third tranche.',
        flagProject: true,
      });
    expect(actRes.status).toBe(201);
    expect(actRes.body.data.projectStatus).toBe('Flagged for Review');
    const actionId = actRes.body.data.action.actionId;

    const respRes = await request(app)
      .patch(`/api/audit-actions/${actionId}/respond`)
      .set('Authorization', `Bearer ${offToken}`)
      .send({
        officialResponse: 'Advance was locked in pre-cast cement procurement at yard; installation begins Friday.',
        officialDocumentRef: 'YARD-CHM-88',
      });
    expect(respRes.status).toBe(200);
    expect(respRes.body.data.action.status).toBe('Official Responded');

    const closeAct = await request(app)
      .patch(`/api/audit-actions/${actionId}/resolve`)
      .set('Authorization', `Bearer ${audToken}`)
      .send({ resolutionOutcome: 'Yard stock verified by inspector; resume drainage slabs.' });
    expect(closeAct.status).toBe(200);
    expect(closeAct.body.data.action.status).toBe('Resolved');

    const closeCmp = await request(app)
      .patch(`/api/complaints/${complaintId}/resolve`)
      .set('Authorization', `Bearer ${audToken}`)
      .send({
        status: 'Action Taken',
        resolutionNote: 'Auditor verified pre-cast material yard invoice and issued work schedule.',
      });
    expect(closeCmp.status).toBe(200);
    expect(closeCmp.body.data.complaint.status).toBe('Action Taken');
  });

  it('allows administrators and demo admins to upload progress photos with physicalProgress updates', async () => {
    const hash = await bcrypt.hash('Pass1234', 10);
    const demoAdmin = await User.create({
      name: 'Demo Admin Uploader',
      email: 'demoadmin.up@nigrani.local',
      passwordHash: hash,
      role: 'admin',
      department: 'Vigilance',
      accountStatus: 'active',
      emailVerified: true,
      isDemoAccount: true,
      demoAccessId: 'JUDGE-ADM-998811',
    });

    const project = await Project.create({
      projectId: 'NGR-RJ-2026-0991',
      name: 'Admin Progress Photo Road',
      description: 'Road widening progress showcase uploaded from admin portal.',
      category: 'Roads and bridges',
      department: 'PWD',
      district: 'Jaipur',
      block: 'Bassi',
      gramPanchayat: 'Bassi',
      village: 'Bassi',
      exactLocation: 'Ward 5 Junction',
      location: { type: 'Point', coordinates: [76.048, 26.832] },
      contractorName: 'Marwar Builders',
      sanctionedBudget: 1200000,
      physicalProgress: 25,
      startDate: new Date('2026-04-01'),
      expectedCompletionDate: new Date('2026-12-30'),
      status: 'In Progress',
      isDemoData: true,
      createdBy: demoAdmin._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/demo-login')
      .send({ accessId: 'JUDGE-ADM-998811' });
    expect(loginRes.status).toBe(200);
    const adminToken = loginRes.body.data.accessToken;

    const samplePng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEwDiqAAAmLwQBF7rN2gAAAABJRU5ErkJggg==';
    const uploadRes = await request(app)
      .post('/api/evidence/verify-upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId: project.projectId,
        title: 'Admin Showcase Sub-Base Progress',
        stage: 'During',
        physicalProgress: 65,
        imageDataUrl: samplePng,
        latitude: 26.832,
        longitude: 76.048,
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.updatedProgress).toBe(65);
    const refreshedProject = await Project.findById(project._id).lean();
    expect(refreshedProject.physicalProgress).toBe(65);

    // Demo admin must still remain blocked from /api/admin/users
    const blockedUsers = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedUsers.status).toBe(403);
    expect(blockedUsers.body.error.code).toBe('DEMO_ADMIN_RESTRICTED');
  });
});
