import { connectDB, disconnectDB } from '../config/db.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Budget } from '../models/Budget.js';
import { Contractor } from '../models/Contractor.js';
import { Counter } from '../models/Counter.js';
import { Panchayat } from '../models/Panchayat.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';

const DEMO_PROJECTS = [
  {
    projectId: 'NGR-RJ-2026-0001',
    name: 'Bassi–Kheri CC Link Road Widening (1.8 km)',
    description:
      'Construction of M-30 grade cement concrete village link road with stone masonry shoulder protection and side drainage along Bassi–Kheri corridor.',
    category: 'Roads and bridges',
    department: 'Public Works Department (PWD)',
    state: 'Rajasthan',
    district: 'Jaipur',
    block: 'Bassi',
    gramPanchayat: 'Bassi',
    village: 'Kheri',
    exactLocation: 'Kheri Primary School Junction to Main Panchayat Road',
    coords: [76.0482, 26.8321],
    contractorName: 'Marwar Civil Infrastructure Pvt Ltd',
    contractorReg: 'RJ-PWD-44102',
    sanctionedBudget: 2450000,
    fundsReleased: 1900000,
    reportedExpenditure: 1450000,
    physicalProgress: 64,
    startDate: '2026-04-01',
    expectedCompletionDate: '2026-12-30',
    status: 'In Progress',
  },
  {
    projectId: 'NGR-RJ-2026-0002',
    name: 'Chaksu Ward 4 Stormwater & Greywater Drain',
    description:
      'Covered RCC stormwater drainage line with silt traps to prevent monsoon waterlogging near Chaksu Gram Panchayat bazaar.',
    category: 'Drainage and sanitation',
    department: 'Panchayati Raj Engineering Cell',
    state: 'Rajasthan',
    district: 'Jaipur',
    block: 'Chaksu',
    gramPanchayat: 'Chaksu',
    village: 'Chaksu Khurd',
    exactLocation: 'Ward 4 Main Market Drain Alignment',
    coords: [75.9481, 26.6012],
    contractorName: 'Aravalli Infra Associates',
    contractorReg: 'RJ-PR-11890',
    sanctionedBudget: 1280000,
    fundsReleased: 1280000,
    reportedExpenditure: 1245000,
    physicalProgress: 100,
    startDate: '2026-01-10',
    expectedCompletionDate: '2026-06-30',
    actualCompletionDate: '2026-06-24',
    status: 'Completed',
  },
  {
    projectId: 'NGR-RJ-2026-0003',
    name: 'Danta Ramgarh Overhead Water Tank (1.5 Lakh Litre)',
    description:
      'Elevated RCC service reservoir with solar pumping manifold and distribution header serving 320 rural households.',
    category: 'Water tanks and reservoirs',
    department: 'Public Health Engineering Department (PHED)',
    state: 'Rajasthan',
    district: 'Sikar',
    block: 'Danta Ramgarh',
    gramPanchayat: 'Danta Ramgarh',
    village: 'Ramgarh',
    exactLocation: 'Near Gram Sabha Community Ground, Ramgarh',
    coords: [75.1743, 27.2564],
    contractorName: 'Shekhawati Jal Nirman Co.',
    contractorReg: 'RJ-PHED-7741',
    sanctionedBudget: 3200000,
    fundsReleased: 2800000,
    reportedExpenditure: 2650000,
    physicalProgress: 38,
    startDate: '2026-02-15',
    expectedCompletionDate: '2026-10-15',
    status: 'Flagged for Review',
  },
  {
    projectId: 'NGR-RJ-2026-0004',
    name: 'Mandore Government Senior Secondary School Science Block',
    description:
      'Addition of three ventilated classrooms, physics/chemistry laboratory rooms, and accessible ramp at Mandore senior school.',
    category: 'Schools and educational buildings',
    department: 'Samagra Shiksha Civil Wing',
    state: 'Rajasthan',
    district: 'Jodhpur',
    block: 'Mandore',
    gramPanchayat: 'Mandore',
    village: 'Daijar',
    exactLocation: 'Govt. Sr. Sec. School Campus, Daijar',
    coords: [73.0479, 26.3489],
    contractorName: 'Jodhpur Stone & Masonry Works',
    contractorReg: 'RJ-EDU-30912',
    sanctionedBudget: 4100000,
    fundsReleased: 3500000,
    reportedExpenditure: 3120000,
    physicalProgress: 85,
    startDate: '2026-03-01',
    expectedCompletionDate: '2026-11-30',
    status: 'Pending Verification',
  },
  {
    projectId: 'NGR-RJ-2026-0005',
    name: 'Phalodi Solar LED High-Mast & Panchayat Streetlight Grid',
    description:
      'Installation of 65 lithium-iron-phosphate solar LED poles along internal village lanes and bus stand approaches.',
    category: 'Streetlights',
    department: 'Rural Electrification & Panchayat Cell',
    state: 'Rajasthan',
    district: 'Jodhpur',
    block: 'Phalodi',
    gramPanchayat: 'Bap',
    village: 'Bap',
    exactLocation: 'Bap Gram Panchayat Main Lanes & Bus Stand',
    coords: [72.5011, 27.3672],
    contractorName: 'Thar Solar Systems LLP',
    contractorReg: 'RJ-RE-55201',
    sanctionedBudget: 960000,
    fundsReleased: 960000,
    reportedExpenditure: 932000,
    physicalProgress: 100,
    startDate: '2026-01-05',
    expectedCompletionDate: '2026-04-30',
    actualCompletionDate: '2026-04-28',
    status: 'Closed',
  },
  {
    projectId: 'NGR-RJ-2026-0006',
    name: 'Gogunda Primary Health Sub-Centre Maternity Wing',
    description:
      'Construction of antenatal examination room, clean delivery bay, medical store, and rainwater harvesting sump.',
    category: 'Public health facilities',
    department: 'Medical & Health Engineering Division',
    state: 'Rajasthan',
    district: 'Udaipur',
    block: 'Gogunda',
    gramPanchayat: 'Gogunda',
    village: 'Nandeshma',
    exactLocation: 'Existing PHC Compound, Nandeshma',
    coords: [73.5326, 24.7618],
    contractorName: 'Mewar Builders Syndicate',
    contractorReg: 'RJ-MH-22048',
    sanctionedBudget: 2850000,
    fundsReleased: 1700000,
    reportedExpenditure: 1490000,
    physicalProgress: 42,
    startDate: '2026-02-01',
    expectedCompletionDate: '2026-09-30',
    status: 'Delayed',
  },
  {
    projectId: 'NGR-RJ-2026-0007',
    name: 'Chohtan Community Hall & Gram Sabha Kendra',
    description:
      'Multi-purpose community centre with shaded courtyard, public digital notice board alcove, and accessible sanitation block.',
    category: 'Community centres',
    department: 'Panchayati Raj Engineering Cell',
    state: 'Rajasthan',
    district: 'Barmer',
    block: 'Chohtan',
    gramPanchayat: 'Chohtan',
    village: 'Chohtan Agor',
    exactLocation: 'Panchayat Bhawan Plot 14, Chohtan',
    coords: [71.0642, 25.4831],
    contractorName: 'Marwar Civil Infrastructure Pvt Ltd',
    contractorReg: 'RJ-PWD-44102',
    sanctionedBudget: 1950000,
    fundsReleased: 1400000,
    reportedExpenditure: 1180000,
    physicalProgress: 60,
    startDate: '2026-05-01',
    expectedCompletionDate: '2027-01-31',
    status: 'In Progress',
  },
  {
    projectId: 'NGR-RJ-2026-0008',
    name: 'Tijara Piped Drinking Water Rising Main Extension',
    description:
      'HDPE distribution pipeline extension (4.2 km) with household tap standposts and pressure control valves.',
    category: 'Drinking water infrastructure',
    department: 'Public Health Engineering Department (PHED)',
    state: 'Rajasthan',
    district: 'Alwar',
    block: 'Tijara',
    gramPanchayat: 'Tijara',
    village: 'Jhiwana',
    exactLocation: 'Jhiwana Booster Station to East Habitation',
    coords: [76.8495, 27.9314],
    contractorName: 'Mewat Waterworks & Infra',
    contractorReg: 'RJ-PHED-8812',
    sanctionedBudget: 1840000,
    fundsReleased: 600000,
    reportedExpenditure: 120000,
    physicalProgress: 12,
    startDate: '2026-09-10',
    expectedCompletionDate: '2027-03-31',
    status: 'In Progress',
  },
  {
    projectId: 'NGR-RJ-2026-0009',
    name: 'Sanganer Culvert & Box Bridge Repair over Nallah',
    description:
      'Twin-cell RCC box culvert replacement and wing wall gabion protection on rural bus route.',
    category: 'Roads and bridges',
    department: 'Public Works Department (PWD)',
    state: 'Rajasthan',
    district: 'Jaipur',
    block: 'Sanganer',
    gramPanchayat: 'Muhana',
    village: 'Muhana',
    exactLocation: 'Muhana Mandi Approach Culvert',
    coords: [75.7418, 26.7845],
    contractorName: 'Aravalli Infra Associates',
    contractorReg: 'RJ-PR-11890',
    sanctionedBudget: 2150000,
    fundsReleased: 2050000,
    reportedExpenditure: 1980000,
    physicalProgress: 94,
    startDate: '2026-03-15',
    expectedCompletionDate: '2026-11-15',
    status: 'Pending Verification',
  },
  {
    projectId: 'NGR-RJ-2026-0010',
    name: 'Bassi Solid & Liquid Waste Segregation Shed',
    description:
      'Decentralized composting pits, roofed dry-waste sorting bay, and soak-pit cluster under Swachh Gram mission.',
    category: 'Drainage and sanitation',
    department: 'Rural Water Supply & Sanitation',
    state: 'Rajasthan',
    district: 'Jaipur',
    block: 'Bassi',
    gramPanchayat: 'Bassi',
    village: 'Tunga',
    exactLocation: 'Tunga Outskirts Revenue Plot 88',
    coords: [76.1124, 26.7593],
    contractorName: 'Jaipur Civic Sanitation Works',
    contractorReg: 'RJ-SWM-1042',
    sanctionedBudget: 780000,
    fundsReleased: 350000,
    reportedExpenditure: 0,
    physicalProgress: 0,
    startDate: '2026-11-01',
    expectedCompletionDate: '2027-04-15',
    status: 'Not Started',
  },
  {
    projectId: 'NGR-RJ-2026-0011',
    name: 'Kumbhalgarh Anganwadi & Youth Library Building',
    description:
      'Single-storey stone-masonry civic library and nutrition centre with solar rooftop backup.',
    category: 'Community centres',
    department: 'Women & Child Development Civil Cell',
    state: 'Rajasthan',
    district: 'Udaipur',
    block: 'Gogunda',
    gramPanchayat: 'Sayra',
    village: 'Sayra',
    exactLocation: 'Sayra Main Chauraha',
    coords: [73.5884, 24.9182],
    contractorName: 'Mewar Builders Syndicate',
    contractorReg: 'RJ-MH-22048',
    sanctionedBudget: 1420000,
    fundsReleased: 0,
    reportedExpenditure: 0,
    physicalProgress: 0,
    startDate: '2026-12-20',
    expectedCompletionDate: '2027-07-30',
    status: 'Approved',
  },
  {
    projectId: 'NGR-RJ-2026-0012',
    name: 'Neem Ka Thana Primary School Boundary Wall & Toilets',
    description:
      '220-metre perimeter masonry wall with steel entry gate and separate boys/girls washroom block.',
    category: 'Schools and educational buildings',
    department: 'Samagra Shiksha Civil Wing',
    state: 'Rajasthan',
    district: 'Sikar',
    block: 'Danta Ramgarh',
    gramPanchayat: 'Losal',
    village: 'Losal Chhoti',
    exactLocation: 'Govt. Upper Primary School, Losal Chhoti',
    coords: [74.9125, 27.4021],
    contractorName: 'Shekhawati Jal Nirman Co.',
    contractorReg: 'RJ-PHED-7741',
    sanctionedBudget: 890000,
    fundsReleased: 0,
    reportedExpenditure: 0,
    physicalProgress: 0,
    startDate: '2027-01-05',
    expectedCompletionDate: '2027-05-30',
    status: 'Submitted',
  },
  {
    projectId: 'NGR-RJ-2026-0013',
    name: 'Luni Check-Dam Desilting & Storage Weir',
    description:
      'Desilting of village earthen bund and stone-pitched spillway strengthening prior to monsoon recharge.',
    category: 'Water tanks and reservoirs',
    department: 'Watershed & Soil Conservation',
    state: 'Rajasthan',
    district: 'Jodhpur',
    block: 'Luni',
    gramPanchayat: 'Luni',
    village: 'Satlana',
    exactLocation: 'Satlana Seasonal Nadi Bund',
    coords: [72.9874, 25.9985],
    contractorName: 'Jodhpur Stone & Masonry Works',
    contractorReg: 'RJ-EDU-30912',
    sanctionedBudget: 1640000,
    fundsReleased: 1640000,
    reportedExpenditure: 1580000,
    physicalProgress: 100,
    startDate: '2026-01-20',
    expectedCompletionDate: '2026-05-31',
    actualCompletionDate: '2026-06-14',
    status: 'Completed',
  },
  {
    projectId: 'NGR-RJ-2026-0014',
    name: 'Bhiwadi–Tijara Rural Health Wellness Clinic',
    description:
      'Outpatient waiting pavilion, diagnostic lab counter, and medical waste storage room.',
    category: 'Public health facilities',
    department: 'Medical & Health Engineering Division',
    state: 'Rajasthan',
    district: 'Alwar',
    block: 'Tijara',
    gramPanchayat: 'Tapukara',
    village: 'Tapukara',
    exactLocation: 'Tapukara Sub-Health Centre Campus',
    coords: [76.8261, 28.1102],
    contractorName: 'Mewat Waterworks & Infra',
    contractorReg: 'RJ-PHED-8812',
    sanctionedBudget: 2300000,
    fundsReleased: 1850000,
    reportedExpenditure: 1790000,
    physicalProgress: 48,
    startDate: '2026-02-10',
    expectedCompletionDate: '2026-08-31',
    status: 'Flagged for Review',
  },
  {
    projectId: 'NGR-RJ-2026-0015',
    name: 'Barmer Solar Borewell & Drinking Water Kiosk',
    description:
      'Solar-powered submersible pump installation with 5,000L elevated storage tank and public water dispensing taps.',
    category: 'Drinking water infrastructure',
    department: 'Public Health Engineering Department (PHED)',
    state: 'Rajasthan',
    district: 'Barmer',
    block: 'Chohtan',
    gramPanchayat: 'Dhanau',
    village: 'Dhanau',
    exactLocation: 'Dhanau Weekly Market Square',
    coords: [71.1583, 25.3186],
    contractorName: 'Thar Solar Systems LLP',
    contractorReg: 'RJ-RE-55201',
    sanctionedBudget: 1120000,
    fundsReleased: 0,
    reportedExpenditure: 0,
    physicalProgress: 0,
    startDate: '2027-01-15',
    expectedCompletionDate: '2027-06-15',
    status: 'Draft',
  },
];

async function seedPhase2() {
  await connectDB();

  const [officialUser, auditorUser, adminUser] = await Promise.all([
    User.findOne({ email: 'official.demo@nigrani.local' }),
    User.findOne({ email: 'auditor.demo@nigrani.local' }),
    User.findOne({ email: 'admin.demo@nigrani.local' }),
  ]);

  const owner = officialUser || adminUser;
  if (!owner) {
    throw new Error('No seeded official or admin user found. Run `npm run seed:users` first.');
  }

  let created = 0;
  let updated = 0;

  for (const item of DEMO_PROJECTS) {
    const panchayat = await Panchayat.findOneAndUpdate(
      {
        name: item.gramPanchayat,
        block: item.block,
        district: item.district,
        state: item.state,
      },
      {
        $setOnInsert: {
          name: item.gramPanchayat,
          block: item.block,
          district: item.district,
          state: item.state,
          centerCoordinates: { type: 'Point', coordinates: item.coords },
          isDemoData: true,
        },
      },
      { upsert: true, new: true }
    );

    const contractor = await Contractor.findOneAndUpdate(
      { registrationNumber: item.contractorReg },
      {
        $setOnInsert: {
          name: item.contractorName,
          registrationNumber: item.contractorReg,
          isDemoData: true,
          createdBy: owner._id,
        },
      },
      { upsert: true, new: true }
    );

    const existing = await Project.findOne({ projectId: item.projectId });
    const history = [
      {
        fromStatus: null,
        toStatus: 'Draft',
        changedBy: owner._id,
        changedByRole: owner.role,
        reason: 'Demonstration project record initialized',
        physicalProgressAtChange: 0,
        changedAt: new Date(item.startDate),
      },
    ];

    if (item.status !== 'Draft') {
      history.push({
        fromStatus: 'Draft',
        toStatus: item.status,
        changedBy: (auditorUser || adminUser || owner)._id,
        changedByRole: ['Completed', 'Closed', 'Flagged for Review'].includes(item.status)
          ? 'auditor'
          : owner.role,
        reason: `Demonstration status set to ${item.status}`,
        physicalProgressAtChange: item.physicalProgress,
        changedAt: new Date(),
      });
    }

    const docPayload = {
      projectId: item.projectId,
      name: item.name,
      description: item.description,
      category: item.category,
      department: item.department,
      state: item.state,
      district: item.district,
      block: item.block,
      gramPanchayat: item.gramPanchayat,
      village: item.village,
      exactLocation: item.exactLocation,
      panchayat: panchayat._id,
      location: {
        type: 'Point',
        coordinates: item.coords,
      },
      contractor: contractor._id,
      contractorName: item.contractorName,
      contractorDetails: {
        registrationNumber: item.contractorReg,
      },
      sanctionedBudget: item.sanctionedBudget,
      fundsReleased: item.fundsReleased,
      reportedExpenditure: item.reportedExpenditure,
      physicalProgress: item.physicalProgress,
      startDate: new Date(item.startDate),
      expectedCompletionDate: new Date(item.expectedCompletionDate),
      actualCompletionDate: item.actualCompletionDate ? new Date(item.actualCompletionDate) : null,
      status: item.status,
      assignedAuditor: auditorUser?._id || null,
      isDemoData: true,
      createdBy: owner._id,
      updatedBy: owner._id,
    };

    let projectDoc;
    if (existing) {
      projectDoc = await Project.findByIdAndUpdate(
        existing._id,
        { $set: docPayload },
        { new: true }
      );
      updated += 1;
    } else {
      projectDoc = await Project.create({
        ...docPayload,
        statusHistory: history,
      });
      created += 1;

      await ActivityLog.create({
        userId: owner._id,
        actorRole: 'system',
        action: 'DEMO_PROJECT_SEEDED',
        entityType: 'Project',
        entityId: projectDoc._id.toString(),
        description: `Seeded demonstration project ${item.projectId}: ${item.name}`,
        metadata: { isDemoData: true, projectId: item.projectId },
      });
    }

    const tranches =
      item.fundsReleased > 0
        ? [
            {
              trancheNumber: 1,
              amount: item.fundsReleased,
              releaseDate: new Date(item.startDate),
              referenceNumber: `${item.projectId}-TR1`,
              remarks: 'Demonstration fund disbursement tranche',
              recordedBy: owner._id,
            },
          ]
        : [];

    await Budget.findOneAndUpdate(
      { projectId: projectDoc._id },
      {
        $set: {
          projectId: projectDoc._id,
          financialYear: '2026-27',
          sanctionedAmount: item.sanctionedBudget,
          releasedAmount: item.fundsReleased,
          reportedExpenditure: item.reportedExpenditure,
          tranches,
          isDemoData: true,
        },
      },
      { upsert: true }
    );
  }

  const currentYear = new Date().getFullYear();
  await Counter.findOneAndUpdate(
    { _id: `project_RA_${currentYear}` },
    { $max: { seq: DEMO_PROJECTS.length } },
    { upsert: true }
  );

  console.log('=== NIGRANI AI — PHASE 2 DEMONSTRATION PROJECTS SEED COMPLETE ===');
  console.log(`Created: ${created}, Updated: ${updated} (Total demo projects: ${DEMO_PROJECTS.length})`);
  console.log('All seeded projects are labeled as DEMONSTRATION DATA (isDemoData: true).');

  await disconnectDB();
}

seedPhase2().catch(async (err) => {
  console.error('Failed to seed Phase 2 demonstration projects:', err);
  await disconnectDB();
  process.exit(1);
});
