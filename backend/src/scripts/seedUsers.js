import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { User } from '../models/User.js';

const DEMO_ACCOUNTS = [
  {
    name: 'Aashish Pandey (Platform Author)',
    email: 'author.demo@nigrani.local',
    role: 'admin',
    demoAccessId: 'AUTHOR-NIGRANI-01',
    department: 'Nigrani Hackathon Demo Studio',
    designation: 'Author & Showcase Coordinator',
    assignedDistricts: ['Jaipur', 'Jodhpur', 'Udaipur', 'Sikar'],
    assignedPanchayats: ['Bassi', 'Chaksu', 'Danta Ramgarh'],
    accountStatus: 'active',
    emailVerified: true,
  },
  {
    name: 'Rajendra Singh Rathore',
    email: 'admin.demo@nigrani.local',
    role: 'admin',
    demoAccessId: 'JUDGE-ADMIN-01',
    department: 'State Vigilance & Digital Audit Cell',
    designation: 'Chief System Administrator',
    assignedDistricts: ['Jaipur', 'Jodhpur', 'Udaipur'],
    assignedPanchayats: [],
    accountStatus: 'active',
    emailVerified: true,
  },
  {
    name: 'Kavita Meena',
    email: 'official.demo@nigrani.local',
    role: 'official',
    demoAccessId: 'JUDGE-OFFICIAL-01',
    department: 'Public Works Department (PWD)',
    designation: 'Block Development Engineer',
    assignedDistricts: ['Jaipur'],
    assignedPanchayats: ['Bassi', 'Chaksu'],
    accountStatus: 'active',
    emailVerified: true,
  },
  {
    name: 'Mahendra Choudhary',
    email: 'official.pending@nigrani.local',
    role: 'official',
    department: 'Rural Water Supply & Sanitation',
    designation: 'Junior Engineer',
    assignedDistricts: ['Sikar'],
    assignedPanchayats: ['Danta Ramgarh'],
    accountStatus: 'pending',
    emailVerified: false,
  },
  {
    name: 'Dr. Sunita Sharma',
    email: 'auditor.demo@nigrani.local',
    role: 'auditor',
    demoAccessId: 'JUDGE-AUDITOR-01',
    department: 'Directorate of Local Fund Audit',
    designation: 'Senior Field Auditor',
    assignedDistricts: ['Jaipur', 'Sikar'],
    assignedPanchayats: ['Bassi', 'Chaksu', 'Danta Ramgarh'],
    accountStatus: 'active',
    emailVerified: true,
  },
  {
    name: 'Ramesh Kumar Verma',
    email: 'citizen.demo@nigrani.local',
    role: 'citizen',
    demoAccessId: 'JUDGE-CITIZEN-01',
    department: '',
    designation: 'Resident — Bassi Gram Panchayat',
    assignedDistricts: ['Jaipur'],
    assignedPanchayats: ['Bassi'],
    accountStatus: 'active',
    emailVerified: true,
  },
];

export async function seedUsers({ manageConnection = true } = {}) {
  const password =
    process.env.DEMO_USER_PASSWORD || `Nigrani_${crypto.randomBytes(6).toString('hex')}9A`;

  if (manageConnection) {
    await connectDB();
  }

  const passwordHash = await bcrypt.hash(password, 12);
  let createdCount = 0;
  let updatedCount = 0;

  for (const account of DEMO_ACCOUNTS) {
    const existing = await User.findOne({ email: account.email });
    if (existing) {
      await User.updateOne(
        { _id: existing._id },
        {
          $set: {
            ...account,
            passwordHash,
            isDemoAccount: true,
          },
        }
      );
      updatedCount += 1;
    } else {
      const created = await User.create({
        ...account,
        passwordHash,
        isDemoAccount: true,
      });

      await ActivityLog.create({
        userId: created._id,
        actorRole: 'system',
        action: 'DEMO_ACCOUNT_SEEDED',
        entityType: 'User',
        entityId: created._id.toString(),
        description: `Seeded demonstration ${account.role} account (${account.accountStatus})`,
        metadata: { isDemoAccount: true, role: account.role },
      });
      createdCount += 1;
    }
  }

  console.log('=== NIGRANI — DEMONSTRATION DATA SEED COMPLETE ===');
  console.log(`Created: ${createdCount}, Updated: ${updatedCount}`);
  console.log('Note: All seeded users are labeled as DEMONSTRATION DATA.');
  for (const account of DEMO_ACCOUNTS) {
    console.log(` - [${account.role.toUpperCase()} | ${account.accountStatus}] ${account.email}`);
  }

  if (manageConnection) {
    await disconnectDB();
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (path.resolve(process.argv[1] || '') === currentFile) {
  seedUsers().catch(async (err) => {
    console.error('Failed to seed demonstration users:', err);
    await disconnectDB();
    process.exit(1);
  });
}
