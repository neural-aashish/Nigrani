import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { AuditAction } from '../src/models/AuditAction.js';
import { Budget } from '../src/models/Budget.js';
import { Complaint } from '../src/models/Complaint.js';
import { Contractor } from '../src/models/Contractor.js';
import { Counter } from '../src/models/Counter.js';
import { GeoEvidence } from '../src/models/GeoEvidence.js';
import { Panchayat } from '../src/models/Panchayat.js';
import { Project } from '../src/models/Project.js';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';

const app = createApp();

async function createAndLoginUser({ name, email, role, department = 'Audit' }) {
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

describe('Evidence Intelligence Graph — Cross-Project Network & RBAC API', () => {
  let auditor;
  let admin;
  let official;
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
      GeoEvidence.deleteMany({}),
      Complaint.deleteMany({}),
      AuditAction.deleteMany({}),
    ]);

    auditor = await createAndLoginUser({
      name: 'Dr. Sunita Sharma',
      email: 'auditor.graph@nigrani.local',
      role: 'auditor',
    });
    admin = await createAndLoginUser({
      name: 'Rajendra Rathore',
      email: 'admin.graph@nigrani.local',
      role: 'admin',
    });
    official = await createAndLoginUser({
      name: 'Kavita Official',
      email: 'official.graph@nigrani.local',
      role: 'official',
      department: 'PWD',
    });
    citizen = await createAndLoginUser({
      name: 'Ramesh Citizen',
      email: 'citizen.graph@nigrani.local',
      role: 'citizen',
      department: '',
    });

    const p1 = await Project.create({
      projectId: 'NGR-GRAPH-001',
      name: 'Sikar Road Lot A',
      description: 'Road concrete paving project in Village A.',
      category: 'Roads and bridges',
      department: 'PWD',
      state: 'Rajasthan',
      district: 'Sikar',
      block: 'Danta Ramgarh',
      gramPanchayat: 'Ramgarh',
      village: 'Village A',
      exactLocation: 'Main Road A',
      location: { type: 'Point', coordinates: [75.17, 27.25] },
      contractorName: 'ABC Construction',
      contractorDetails: { registrationNumber: 'RJ-ABC-101' },
      sanctionedBudget: 2000000,
      fundsReleased: 1800000,
      reportedExpenditure: 1600000,
      physicalProgress: 40,
      startDate: new Date('2026-02-01'),
      expectedCompletionDate: new Date('2026-11-01'),
      status: 'Flagged for Review',
      createdBy: official.user._id,
    });

    const p2 = await Project.create({
      projectId: 'NGR-GRAPH-002',
      name: 'Alwar Road Lot B',
      description: 'Road concrete paving project in Village B.',
      category: 'Roads and bridges',
      department: 'PWD',
      state: 'Rajasthan',
      district: 'Alwar',
      block: 'Tijara',
      gramPanchayat: 'Tapukara',
      village: 'Village B',
      exactLocation: 'Main Road B',
      location: { type: 'Point', coordinates: [76.82, 28.11] },
      contractorName: 'XYZ Infra',
      contractorDetails: { registrationNumber: 'RJ-XYZ-202' },
      sanctionedBudget: 1500000,
      fundsReleased: 1200000,
      reportedExpenditure: 950000,
      physicalProgress: 52,
      startDate: new Date('2026-03-01'),
      expectedCompletionDate: new Date('2026-12-01'),
      status: 'Flagged for Review',
      supportingDocuments: [
        {
          title: 'Bitumen & Aggregate Supply Bill',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-1045',
          notes: 'Invoice submitted for batch claim',
        },
      ],
      createdBy: official.user._id,
    });

    const p3 = await Project.create({
      projectId: 'NGR-GRAPH-003',
      name: 'Alwar Culvert Lot C',
      description: 'Culvert strengthening project in Village C.',
      category: 'Roads and bridges',
      department: 'PWD',
      state: 'Rajasthan',
      district: 'Alwar',
      block: 'Tijara',
      gramPanchayat: 'Tijara',
      village: 'Village C',
      exactLocation: 'Main Culvert C',
      location: { type: 'Point', coordinates: [76.85, 27.93] },
      contractorName: 'XYZ Infra',
      contractorDetails: { registrationNumber: 'RJ-XYZ-202' },
      sanctionedBudget: 2500000,
      fundsReleased: 1400000,
      reportedExpenditure: 900000,
      physicalProgress: 48,
      startDate: new Date('2026-04-01'),
      expectedCompletionDate: new Date('2027-01-01'),
      status: 'In Progress',
      supportingDocuments: [
        {
          title: 'Duplicate Bill Ref Submission',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-1045',
          notes: 'Matching invoice number across lot',
        },
      ],
      createdBy: official.user._id,
    });

    await Project.create([
      {
        projectId: 'NGR-CLEAN-010',
        name: 'Clean Jaipur Drain',
        description: 'Stormwater drain completed properly.',
        category: 'Drainage and sanitation',
        department: 'PWD',
        state: 'Rajasthan',
        district: 'Jaipur',
        block: 'Chaksu',
        gramPanchayat: 'Chaksu',
        village: 'Chaksu',
        exactLocation: 'Ward 4',
        location: { type: 'Point', coordinates: [75.94, 26.6] },
        contractorName: 'Clean Infra Co',
        contractorDetails: { registrationNumber: 'RJ-CLN-999' },
        sanctionedBudget: 1000000,
        fundsReleased: 1000000,
        reportedExpenditure: 980000,
        physicalProgress: 100,
        startDate: new Date('2026-01-01'),
        expectedCompletionDate: new Date('2026-06-01'),
        status: 'Completed',
        createdBy: official.user._id,
      },
      {
        projectId: 'NGR-CLEAN-011',
        name: 'Clean Jaipur Culvert',
        description: 'Culvert completed cleanly with zero flags.',
        category: 'Roads and bridges',
        department: 'PWD',
        state: 'Rajasthan',
        district: 'Jaipur',
        block: 'Sanganer',
        gramPanchayat: 'Muhana',
        village: 'Muhana',
        exactLocation: 'Mandir Road',
        location: { type: 'Point', coordinates: [75.74, 26.78] },
        contractorName: 'Clean Infra Co',
        contractorDetails: { registrationNumber: 'RJ-CLN-999' },
        sanctionedBudget: 1100000,
        fundsReleased: 1100000,
        reportedExpenditure: 1040000,
        physicalProgress: 100,
        startDate: new Date('2026-01-10'),
        expectedCompletionDate: new Date('2026-06-20'),
        status: 'Completed',
        createdBy: official.user._id,
      },
    ]);

    await GeoEvidence.create([
      {
        project: p1._id,
        projectId: p1.projectId,
        title: 'Sikar Staging Evidence',
        stage: 'During',
        satellitePass: {
          beforeImageUrl: '/evidence/sat-school-before.jpg',
          afterImageUrl: '/evidence/sat-tank-incomplete.jpg',
        },
        fieldPhoto: {
          imageUrl: '/evidence/field-tank-staging.jpg',
          latitude: 27.252,
          longitude: 75.172,
          gpsDriftMeters: 196.4,
          sha256Checksum: 'shared1111222233334444555566667777888899990000aaaabbbbccccddddee',
          perceptualHash: 'e4f1ce1a906b19f8',
        },
        aiScreening: { verdict: 'Progress Mismatch', authenticityScore: 44 },
      },
      {
        project: p2._id,
        projectId: p2.projectId,
        title: 'Alwar Staging Reused Photo',
        stage: 'During',
        satellitePass: {
          beforeImageUrl: '/evidence/sat-school-before.jpg',
          afterImageUrl: '/evidence/sat-tank-incomplete.jpg',
        },
        fieldPhoto: {
          imageUrl: '/evidence/field-tank-staging.jpg',
          latitude: 28.111,
          longitude: 76.821,
          gpsDriftMeters: 142.8,
          sha256Checksum: 'shared1111222233334444555566667777888899990000aaaabbbbccccddddff',
          perceptualHash: 'e4f1ce1a906b19fa',
        },
        aiScreening: { verdict: 'Duplicate Detected', duplicateMatchFound: true, matchedProjectId: p1.projectId },
      },
    ]);
  });

  it('enforces auditor/admin RBAC on all intelligence graph endpoints', async () => {
    const anonRes = await request(app).get('/api/intelligence-graph');
    expect(anonRes.status).toBe(401);

    const citizenRes = await request(app)
      .get('/api/intelligence-graph')
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(citizenRes.status).toBe(403);

    const officialRes = await request(app)
      .get('/api/intelligence-graph')
      .set('Authorization', `Bearer ${official.token}`);
    expect(officialRes.status).toBe(403);

    const auditorRes = await request(app)
      .get('/api/intelligence-graph')
      .set('Authorization', `Bearer ${auditor.token}`);
    expect(auditorRes.status).toBe(200);
    expect(auditorRes.body.success).toBe(true);

    const adminRes = await request(app)
      .get('/api/intelligence-graph')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(200);
  });

  it('discovers multi-project suspicion clusters, inspects underlying nodes, and matches invoice numbers', async () => {
    const graphRes = await request(app)
      .get('/api/intelligence-graph')
      .set('Authorization', `Bearer ${auditor.token}`);

    expect(graphRes.status).toBe(200);
    const data = graphRes.body.data;
    expect(data.summary.suspiciousClustersCount).toBe(1);
    expect(data.summary.crossProjectReusedImageGroups).toBe(1);
    expect(data.summary.repeatedInvoiceRefs).toBe(1);
    expect(data.summary.benignSharedContractorsCount).toBe(1);

    const cluster = data.clusters[0];
    expect(cluster.projectIds).toEqual(['NGR-GRAPH-001', 'NGR-GRAPH-002', 'NGR-GRAPH-003']);
    expect(cluster.signalFlags.imageReuse).toBe(true);
    expect(cluster.signalFlags.repeatedInvoice).toBe(true);
    expect(cluster.signalFlags.locationAnomaly).toBe(true);
    expect(cluster.signalFlags.financialVariance).toBe(true);

    const invNodeRes = await request(app)
      .get('/api/intelligence-graph/node')
      .query({ nodeId: 'inv:INV-RJ-2026-1045' })
      .set('Authorization', `Bearer ${auditor.token}`);
    expect(invNodeRes.status).toBe(200);
    expect(invNodeRes.body.data.nodeType).toBe('invoice');
    expect(invNodeRes.body.data.record.distinctProjects).toEqual(['NGR-GRAPH-002', 'NGR-GRAPH-003']);

    const imgNode = data.nodes.find((n) => n.nodeType === 'image');
    expect(imgNode).toBeTruthy();
    const imgNodeRes = await request(app)
      .get('/api/intelligence-graph/node')
      .query({ nodeId: imgNode.id })
      .set('Authorization', `Bearer ${auditor.token}`);
    expect(imgNodeRes.status).toBe(200);
    expect(imgNodeRes.body.data.record.submissions).toHaveLength(2);

    const extractRes = await request(app)
      .post('/api/intelligence-graph/extract-invoice')
      .set('Authorization', `Bearer ${auditor.token}`)
      .send({
        fileName: 'contractor_bill.txt',
        rawText: 'XYZ Infra\nInvoice No: INV-RJ-2026-1045\nAmount: Rs. 4,50,000',
      });
    expect(extractRes.status).toBe(200);
    expect(extractRes.body.data.primaryInvoiceNumber).toBe('INV-RJ-2026-1045');
    expect(extractRes.body.data.duplicateFoundInRegistry).toBe(true);
    expect(extractRes.body.data.crossProjectMatches).toHaveLength(2);
  });
});
