import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { AuditAction } from '../models/AuditAction.js';
import { Budget } from '../models/Budget.js';
import { Complaint } from '../models/Complaint.js';
import { Contractor } from '../models/Contractor.js';
import { Counter } from '../models/Counter.js';
import { DroneProvider } from '../models/DroneProvider.js';
import { DroneRequest } from '../models/DroneRequest.js';
import { GeoEvidence } from '../models/GeoEvidence.js';
import { Panchayat } from '../models/Panchayat.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { seedSiteDna } from './seedSiteDna.js';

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

export async function seedPhase2({ manageConnection = true } = {}) {
  if (manageConnection) {
    await connectDB();
  }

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

    const DEMO_SUPPORTING_DOCS = {
      'NGR-RJ-2026-0001': [
        {
          title: 'Chainage 0+900 Link Road Measurement Book',
          documentType: 'Measurement Book',
          referenceNumber: 'MB-RJ-2026-0001',
          notes: 'Verified concrete batching register and slab thickness check.',
        },
      ],
      'NGR-RJ-2026-0002': [
        {
          title: 'Ward 4 Stormwater Final Contractor Invoice',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-0002',
          notes: 'Full GST bill verified against 100% completion MB.',
        },
      ],
      'NGR-RJ-2026-0003': [
        {
          title: 'Overhead Tank Staging & RCC Formwork Invoice #3',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-1045',
          notes: 'Claimed Rs. 12,40,000 for staging columns and shuttering hire.',
        },
      ],
      'NGR-RJ-2026-0004': [
        {
          title: 'Science Wing Roof Slab Structural Certification',
          documentType: 'Measurement Book',
          referenceNumber: 'MB-RJ-2026-0004',
          notes: 'Samagra Shiksha Junior Engineer inspection MB.',
        },
      ],
      'NGR-RJ-2026-0008': [
        {
          title: 'Tijara Rising Main HDPE Trenching Bill #1',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-0812',
          notes: 'Initial mobilization and HDPE pipe delivery voucher.',
        },
      ],
      'NGR-RJ-2026-0009': [
        {
          title: 'Muhana Box Culvert Final Settlement Voucher',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-0009',
          notes: 'Final settlement approved subject to audit sign-off.',
        },
      ],
      'NGR-RJ-2026-0012': [
        {
          title: 'Neem Ka Thana Boundary Wall Mason Register',
          documentType: 'Measurement Book',
          referenceNumber: 'INV-RJ-2026-1204',
          notes: 'Work order baseline bill before site commencement.',
        },
      ],
      'NGR-RJ-2026-0013': [
        {
          title: 'Satlana Weir Desilting Quantity Sheet',
          documentType: 'Measurement Book',
          referenceNumber: 'MB-RJ-2026-0013',
          notes: 'Verified post-desilting earthwork volume measurement.',
        },
      ],
      'NGR-RJ-2026-0014': [
        {
          title: 'Wellness Clinic Diagnostic Block Civil Invoice',
          documentType: 'Tax Invoice',
          referenceNumber: 'INV-RJ-2026-1045',
          notes: 'Claimed Rs. 6,40,000 masonry/formwork invoice under reference INV-RJ-2026-1045.',
        },
      ],
    };

    const seedDocs = DEMO_SUPPORTING_DOCS[item.projectId] || [];

    let projectDoc;
    if (existing) {
      const updateOps = { $set: docPayload };
      if (!existing.supportingDocuments?.length && seedDocs.length > 0) {
        updateOps.$set.supportingDocuments = seedDocs.map((doc) => ({
          ...doc,
          uploadedBy: owner._id,
          uploadedAt: new Date(item.startDate),
        }));
      }
      projectDoc = await Project.findByIdAndUpdate(
        existing._id,
        updateOps,
        { new: true }
      );
      updated += 1;
    } else {
      projectDoc = await Project.create({
        ...docPayload,
        supportingDocuments: seedDocs.map((doc) => ({
          ...doc,
          uploadedBy: owner._id,
          uploadedAt: new Date(item.startDate),
        })),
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

  const EVIDENCE_BLUEPRINTS = {
    'NGR-RJ-2026-0001': {
      title: 'Bassi–Kheri CC Link Road · Satellite Pass & Chainage 0+900 Photo',
      stage: 'During',
      beforeImageUrl: '/evidence/sat-road-before.jpg',
      afterImageUrl: '/evidence/sat-road-after.jpg',
      fieldImageUrl: '/evidence/field-road-paving.jpg',
      beforeDate: '2026-03-18T05:10:00Z',
      afterDate: '2026-12-11T05:14:00Z',
      fieldDate: '2026-12-12T10:42:00+05:30',
      latOffset: 0.00003,
      lngOffset: 0.00002,
      gpsDriftMeters: 3.9,
      bearing: 46,
      changeScore: 84,
      ssim: 0.91,
      verdict: 'Verified Match',
      reviewStatus: 'Verified',
      reviewNote: 'Concrete road alignment and sandstone shoulders match sanctioned corridor.',
      aiNote: 'High structural match between satellite road alignment and EXIF-tagged smartphone capture within 4m geofence.',
      polygon: [[12, 86], [28, 86], [88, 14], [74, 14]],
      pin: [54, 48],
      sha256: 'b9a4f1c80e24981ab02f79d47c8e9012f7e49c6e811245b9a4f1c80e249883d1',
      pHash: 'd029a492cb5e7a75',
    },
    'NGR-RJ-2026-0002': {
      title: 'Chaksu Ward 4 Stormwater & Embankment Reservoir Inspection',
      stage: 'After',
      beforeImageUrl: '/evidence/sat-road-before.jpg',
      afterImageUrl: '/evidence/sat-reservoir.jpg',
      fieldImageUrl: '/evidence/field-reservoir-pond.jpg',
      beforeDate: '2026-01-05T05:05:00Z',
      afterDate: '2026-12-08T05:12:00Z',
      fieldDate: '2026-12-09T09:18:00+05:30',
      latOffset: -0.00004,
      lngOffset: 0.00003,
      gpsDriftMeters: 5.2,
      bearing: 132,
      changeScore: 93,
      ssim: 0.94,
      verdict: 'Verified Match',
      reviewStatus: 'Verified',
      reviewNote: 'Stone masonry apron, spillway inlet, and water retention verified on field audit.',
      aiNote: 'Clear water retention footprint and perimeter stone pitching corroborate 100% physical completion.',
      polygon: [[24, 34], [54, 24], [76, 36], [68, 72], [32, 66]],
      pin: [50, 52],
      sha256: '0e25d4c19f701a884c3902a17e6b4300192fa1c7388201a50e25d4c19f70c51a',
      pHash: 'cfb493e8f2c92438',
    },
    'NGR-RJ-2026-0003': {
      title: 'Danta Ramgarh Overhead Tank · Incomplete Staging vs 82% Expenditure',
      stage: 'During',
      beforeImageUrl: '/evidence/sat-school-before.jpg',
      afterImageUrl: '/evidence/sat-tank-incomplete.jpg',
      fieldImageUrl: '/evidence/field-tank-staging.jpg',
      beforeDate: '2026-02-02T05:15:00Z',
      afterDate: '2026-12-14T05:22:00Z',
      fieldDate: '2026-12-14T14:36:00+05:30',
      latOffset: 0.00142,
      lngOffset: -0.00118,
      gpsDriftMeters: 196.4,
      bearing: 214,
      changeScore: 39,
      ssim: 0.58,
      verdict: 'Progress Mismatch',
      reviewStatus: 'Flagged',
      reviewNote: 'Only staging columns erected; tank bowl missing despite ₹26.5L reported expenditure.',
      aiNote: 'Flagged: 82.8% budget utilized against 38% physical progress; GPS offset 196.4 m from approved compound.',
      polygon: [[34, 36], [64, 36], [64, 66], [34, 66]],
      pin: [51, 50],
      sha256: '452c90b7d1128ae4e7a002c6c5f9b4d09811ee4320f9b111452c90b7d112912e',
      pHash: 'e4f1ce1a906b19f8',
    },
    'NGR-RJ-2026-0004': {
      title: 'Mandore School Science Block · Roof Slab & Ramp Verification',
      stage: 'After',
      beforeImageUrl: '/evidence/sat-school-before.jpg',
      afterImageUrl: '/evidence/sat-school-block.jpg',
      fieldImageUrl: '/evidence/field-school-wing.jpg',
      beforeDate: '2026-02-20T05:08:00Z',
      afterDate: '2026-12-10T05:18:00Z',
      fieldDate: '2026-12-11T11:24:00+05:30',
      latOffset: 0.00005,
      lngOffset: -0.00004,
      gpsDriftMeters: 6.8,
      bearing: 88,
      changeScore: 89,
      ssim: 0.89,
      verdict: 'Verified Match',
      reviewStatus: 'Unreviewed',
      reviewNote: '',
      aiNote: 'New white roof wing footprint matches structural sanction; awaiting final auditor sign-off.',
      polygon: [[46, 26], [82, 26], [82, 54], [46, 54]],
      pin: [64, 42],
      sha256: '71f892d4a5c88031227bc190fe44871290ac2117bc83091f71f892d4a5c8899a',
      pHash: 'a1b48f874848b73f',
    },
    'NGR-RJ-2026-0009': {
      title: 'Sanganer Box Culvert & Approach Road · Final Field Geo-Tag',
      stage: 'After',
      beforeImageUrl: '/evidence/sat-road-before.jpg',
      afterImageUrl: '/evidence/sat-road-after.jpg',
      fieldImageUrl: '/evidence/field-road-paving.jpg',
      beforeDate: '2026-03-10T05:11:00Z',
      afterDate: '2026-12-06T05:16:00Z',
      fieldDate: '2026-12-07T16:05:00+05:30',
      latOffset: -0.00006,
      lngOffset: 0.00005,
      gpsDriftMeters: 8.3,
      bearing: 310,
      changeScore: 86,
      ssim: 0.87,
      verdict: 'Verified Match',
      reviewStatus: 'Unreviewed',
      reviewNote: '',
      aiNote: 'Approach slab alignment verified within 9m of registered culvert coordinates.',
      polygon: [[18, 78], [32, 82], [78, 28], [66, 22]],
      pin: [48, 52],
      sha256: '9d18e3b0072a1c448f31029ee41ab8731c490e127d4491b19d18e3b0072a4412',
      pHash: 'e4b2a901c873f120',
    },
    'NGR-RJ-2026-0013': {
      title: 'Luni Check-Dam & Storage Weir · Post-Desilting Satellite Check',
      stage: 'After',
      beforeImageUrl: '/evidence/sat-road-before.jpg',
      afterImageUrl: '/evidence/sat-reservoir.jpg',
      fieldImageUrl: '/evidence/field-reservoir-pond.jpg',
      beforeDate: '2026-01-12T05:04:00Z',
      afterDate: '2026-12-04T05:19:00Z',
      fieldDate: '2026-12-05T08:51:00+05:30',
      latOffset: 0.00004,
      lngOffset: 0.00004,
      gpsDriftMeters: 5.9,
      bearing: 165,
      changeScore: 91,
      ssim: 0.92,
      verdict: 'Verified Match',
      reviewStatus: 'Verified',
      reviewNote: 'Weir wall and basin capacity verified after desilting.',
      aiNote: 'Surface water containment and bund wall geometry confirmed across satellite pass and field photo.',
      polygon: [[22, 30], [56, 22], [78, 38], [68, 74], [30, 68]],
      pin: [51, 49],
      sha256: '6a41b8e20f99c72110a5e4c2198fb003421bc987a2204f1e6a41b8e20f99c721',
      pHash: 'b18f74e209c6d312',
    },
    'NGR-RJ-2026-0014': {
      title: 'Bhiwadi–Tijara Clinic · Reused Staging Photo & Coordinate Drift',
      stage: 'During',
      beforeImageUrl: '/evidence/sat-school-before.jpg',
      afterImageUrl: '/evidence/sat-tank-incomplete.jpg',
      fieldImageUrl: '/evidence/field-tank-staging.jpg',
      beforeDate: '2026-02-12T05:10:00Z',
      afterDate: '2026-12-14T05:25:00Z',
      fieldDate: '2026-12-15T11:18:00+05:30',
      latOffset: 0.00105,
      lngOffset: 0.00084,
      gpsDriftMeters: 142.8,
      bearing: 198,
      changeScore: 41,
      ssim: 0.56,
      verdict: 'Duplicate Detected',
      duplicateMatchFound: true,
      matchedProjectId: 'NGR-RJ-2026-0003',
      similarityPct: 100,
      reviewStatus: 'Flagged',
      reviewNote: 'Submitted photograph matches NGR-RJ-2026-0003 Sikar staging image and shows +142.8 m GPS drift.',
      aiNote: 'Flagged: exact perceptual match (pHash e4f1ce1a906b19f8) with Danta Ramgarh Tank and 77.8% budget spend vs 48% progress.',
      polygon: [[30, 34], [66, 34], [66, 68], [30, 68]],
      pin: [50, 50],
      sha256: '452c90b7d1128ae4e7a002c6c5f9b4d09811ee4320f9b111452c90b7d112912e',
      pHash: 'e4f1ce1a906b19f8',
    },
    'NGR-RJ-2026-0008': {
      title: 'Tijara Rising Main · Recompressed Site Photo Check',
      stage: 'During',
      beforeImageUrl: '/evidence/sat-school-before.jpg',
      afterImageUrl: '/evidence/sat-tank-incomplete.jpg',
      fieldImageUrl: '/evidence/field-tank-staging.jpg',
      beforeDate: '2026-09-12T05:10:00Z',
      afterDate: '2026-12-15T05:30:00Z',
      fieldDate: '2026-12-15T15:40:00+05:30',
      latOffset: 0.00008,
      lngOffset: 0.00006,
      gpsDriftMeters: 10.6,
      bearing: 95,
      changeScore: 44,
      ssim: 0.62,
      verdict: 'Duplicate Detected',
      duplicateMatchFound: true,
      matchedProjectId: 'NGR-RJ-2026-0014',
      similarityPct: 98.4,
      reviewStatus: 'Unreviewed',
      reviewNote: '',
      aiNote: 'Recompressed copy visually matches staging photograph submitted on Alwar & Sikar works (98.4% pHash similarity, Hamming distance 1).',
      polygon: [[28, 32], [68, 32], [68, 70], [28, 70]],
      pin: [49, 49],
      sha256: '8821d3e9f0124ca7b60091e3a1f7c4200911ad7420e8c2298821d3e9f0124b9c',
      pHash: 'e4f1ce1a906b19fa',
    },
  };

  for (const [projCode, spec] of Object.entries(EVIDENCE_BLUEPRINTS)) {
    const projectDoc = await Project.findOne({ projectId: projCode });
    if (!projectDoc) continue;
    const [projLng, projLat] = projectDoc.location.coordinates;

    await GeoEvidence.findOneAndUpdate(
      { projectId: projCode, stage: spec.stage },
      {
        $set: {
          project: projectDoc._id,
          projectId: projCode,
          title: spec.title,
          stage: spec.stage,
          satellitePass: {
            provider: 'Simulated Sentinel-2 / Cartosat Orthophoto (Demo)',
            resolutionLabel: '0.5 m / px · Nadir Orthophoto',
            beforeCapturedAt: new Date(spec.beforeDate),
            afterCapturedAt: new Date(spec.afterDate),
            beforeImageUrl: spec.beforeImageUrl,
            afterImageUrl: spec.afterImageUrl,
            beforeImageWidth: 1024,
            beforeImageHeight: 1024,
            afterImageWidth: 1024,
            afterImageHeight: 1024,
            cloudCoverPct: 1.9,
            changeDetectionScore: spec.changeScore,
            footprintPolygon: spec.polygon,
          },
          fieldPhoto: {
            imageUrl: spec.fieldImageUrl,
            imageWidth: 1200,
            imageHeight: 900,
            capturedAt: new Date(spec.fieldDate),
            deviceModel: 'Android Field Inspector · EXIF GPS v2.3',
            latitude: Number((projLat + spec.latOffset).toFixed(5)),
            longitude: Number((projLng + spec.lngOffset).toFixed(5)),
            compassBearingDeg: spec.bearing,
            altitudeMeters: 368,
            gpsDriftMeters: spec.gpsDriftMeters,
            sha256Checksum: spec.sha256,
            perceptualHash: spec.pHash,
            pinPercent: spec.pin,
          },
          aiScreening: {
            verdict: spec.verdict,
            ssimScore: spec.ssim,
            duplicateMatchFound: Boolean(spec.duplicateMatchFound),
            matchedProjectId: spec.matchedProjectId || '',
            similarityPct: spec.similarityPct || 0,
            notes: spec.aiNote,
          },
          auditorReview: {
            status: spec.reviewStatus,
            note: spec.reviewNote,
            reviewedBy: spec.reviewStatus !== 'Unreviewed' ? auditorUser?._id || null : null,
            reviewedByName: spec.reviewStatus !== 'Unreviewed' ? auditorUser?.name || 'Dr. Sunita Sharma' : '',
            reviewedAt: spec.reviewStatus !== 'Unreviewed' ? new Date(spec.fieldDate) : null,
          },
          isDemoData: true,
        },
      },
      { upsert: true, new: true }
    );
  }

  const DEMO_DRONE_PROVIDERS = [
    {
      providerId: 'DRN-RJ-001',
      companyName: 'SkyGrid GeoMetrics Jaipur',
      pilotName: 'Raghavendra Rathore',
      dgcaUin: 'UAIN-IN-RJ-4410',
      rpcNumber: 'RPC-DGCA-2025-881',
      equipmentModel: 'DJI Matrice 350 RTK + Zenmuse P1',
      accuracyLabel: '1.2 cm/px RTK',
      districts: ['Jaipur', 'Sikar', 'Alwar'],
      capabilities: ['RTK Orthophoto', 'Corridor LiDAR', 'Volumetric Audit'],
      dailyRateInr: 14500,
      contactPhone: '+91 98290 44120',
      contactEmail: 'dispatch@skygridgeo.example.in',
      availabilityStatus: 'Available',
      rating: 4.9,
      completedSurveys: 46,
    },
    {
      providerId: 'DRN-RJ-002',
      companyName: 'Thar Aerial Survey & LiDAR',
      pilotName: 'Vikramaditya Bhati',
      dgcaUin: 'UAIN-IN-RJ-5108',
      rpcNumber: 'RPC-DGCA-2025-912',
      equipmentModel: 'ideaForge Q6 V2 PPK Mapping Drone',
      accuracyLabel: '1.5 cm/px PPK',
      districts: ['Jodhpur', 'Barmer', 'Pali'],
      capabilities: ['RTK Orthophoto', 'Before/After Aerial Video', 'Corridor LiDAR'],
      dailyRateInr: 12000,
      contactPhone: '+91 94141 78210',
      contactEmail: 'ops@tharaerial.example.in',
      availabilityStatus: 'Available',
      rating: 4.8,
      completedSurveys: 38,
    },
    {
      providerId: 'DRN-RJ-003',
      companyName: 'Aravalli Thermal & Canal Drones',
      pilotName: 'Priyanka Shekhawat',
      dgcaUin: 'UAIN-IN-RJ-6092',
      rpcNumber: 'RPC-DGCA-2026-104',
      equipmentModel: 'Autel EVO Max 4T + Thermal Sensor',
      accuracyLabel: '2.0 cm/px + Thermal',
      districts: ['Sikar', 'Jaipur', 'Jhunjhunu'],
      capabilities: ['Thermal Seepage', 'RTK Orthophoto', 'Before/After Aerial Video'],
      dailyRateInr: 13500,
      contactPhone: '+91 97845 31009',
      contactEmail: 'flights@aravallidrones.example.in',
      availabilityStatus: 'Available',
      rating: 4.9,
      completedSurveys: 29,
    },
    {
      providerId: 'DRN-RJ-004',
      companyName: 'Mewar InfraScan Aviation',
      pilotName: 'Harshvardhan Sisodia',
      dgcaUin: 'UAIN-IN-RJ-7214',
      rpcNumber: 'RPC-DGCA-2025-655',
      equipmentModel: 'DJI Mavic 3 Enterprise RTK',
      accuracyLabel: '1.8 cm/px RTK',
      districts: ['Udaipur', 'Rajsamand', 'Chittorgarh'],
      capabilities: ['RTK Orthophoto', 'Volumetric Audit', 'Before/After Aerial Video'],
      dailyRateInr: 9500,
      contactPhone: '+91 96602 19844',
      contactEmail: 'survey@mewarinfrascan.example.in',
      availabilityStatus: 'On Standby',
      rating: 4.7,
      completedSurveys: 21,
    },
    {
      providerId: 'DRN-RJ-005',
      companyName: 'BhumiScan Panchayat Photogrammetry',
      pilotName: 'Sandeep Chaudhary',
      dgcaUin: 'UAIN-IN-RJ-8390',
      rpcNumber: 'RPC-DGCA-2026-229',
      equipmentModel: 'Asteria A200-XT Surveying UAV',
      accuracyLabel: '1.0 cm/px Survey Grade',
      districts: ['Jaipur', 'Jodhpur', 'Udaipur', 'Sikar'],
      capabilities: ['RTK Orthophoto', 'Corridor LiDAR', 'Thermal Seepage', 'Volumetric Audit'],
      dailyRateInr: 16000,
      contactPhone: '+91 99280 55431',
      contactEmail: 'connect@bhumiscan.example.in',
      availabilityStatus: 'Available',
      rating: 5.0,
      completedSurveys: 64,
    },
  ];

  const providerDocs = {};
  for (const prov of DEMO_DRONE_PROVIDERS) {
    providerDocs[prov.providerId] = await DroneProvider.findOneAndUpdate(
      { providerId: prov.providerId },
      { $set: { ...prov, verified: true, createdBy: owner._id, isDemoData: true } },
      { upsert: true, new: true }
    );
  }

  const [p1, p3] = await Promise.all([
    Project.findOne({ projectId: 'NGR-RJ-2026-0001' }),
    Project.findOne({ projectId: 'NGR-RJ-2026-0003' }),
  ]);
  if (p1 && providerDocs['DRN-RJ-001']) {
    await DroneRequest.findOneAndUpdate(
      { requestCode: 'DSR-2026-1001' },
      {
        $set: {
          requestCode: 'DSR-2026-1001',
          provider: providerDocs['DRN-RJ-001']._id,
          providerId: 'DRN-RJ-001',
          providerName: providerDocs['DRN-RJ-001'].companyName,
          project: p1._id,
          projectId: p1.projectId,
          projectName: p1.name,
          requestedBy: owner._id,
          requestedByName: owner.name,
          requesterRole: 'official',
          surveyStage: 'During',
          preferredDate: '2026-12-22',
          deliverables: ['RTK Orthophoto', 'Corridor LiDAR'],
          siteAreaHectares: 6.2,
          estimatedFeeInr: 14500,
          notes: 'Verify 1.8 km link road shoulder masonry and drain cross-slope.',
          status: 'Confirmed',
          operatorContactSnapshot: {
            pilotName: providerDocs['DRN-RJ-001'].pilotName,
            contactPhone: providerDocs['DRN-RJ-001'].contactPhone,
            contactEmail: providerDocs['DRN-RJ-001'].contactEmail,
            dgcaUin: providerDocs['DRN-RJ-001'].dgcaUin,
          },
          isDemoData: true,
        },
      },
      { upsert: true }
    );
  }
  if (p3 && providerDocs['DRN-RJ-003']) {
    await DroneRequest.findOneAndUpdate(
      { requestCode: 'DSR-2026-1002' },
      {
        $set: {
          requestCode: 'DSR-2026-1002',
          provider: providerDocs['DRN-RJ-003']._id,
          providerId: 'DRN-RJ-003',
          providerName: providerDocs['DRN-RJ-003'].companyName,
          project: p3._id,
          projectId: p3.projectId,
          projectName: p3.name,
          requestedBy: (auditorUser || owner)._id,
          requestedByName: (auditorUser || owner).name,
          requesterRole: 'auditor',
          surveyStage: 'Audit',
          preferredDate: '2026-12-24',
          deliverables: ['Thermal Seepage', 'RTK Orthophoto'],
          siteAreaHectares: 3.4,
          estimatedFeeInr: 13500,
          notes: 'Priority audit dispatch due to 82.8% expenditure vs 38% tank staging progress.',
          status: 'Requested',
          operatorContactSnapshot: {
            pilotName: providerDocs['DRN-RJ-003'].pilotName,
            contactPhone: providerDocs['DRN-RJ-003'].contactPhone,
            contactEmail: providerDocs['DRN-RJ-003'].contactEmail,
            dgcaUin: providerDocs['DRN-RJ-003'].dgcaUin,
          },
          isDemoData: true,
        },
      },
      { upsert: true }
    );
  }

  // Stage 5 seeded Accountability Records: Citizen Complaints & Auditor Clarifications
  const p9 = await Project.findOne({ projectId: 'NGR-RJ-2026-0009' });
  if (p3) {
    await Complaint.findOneAndUpdate(
      { complaintId: 'CMP-2026-0001' },
      {
        $set: {
          complaintId: 'CMP-2026-0001',
          project: p3._id,
          projectId: p3.projectId,
          citizenName: 'Mahendra Singh Shekhawat',
          category: 'Overbilling / Fund Irregularity',
          description:
            'Over 82% of sanctioned water tank funds are reported spent while concrete staging columns have paused near 38% height.',
          locationNote: 'Near Gram Sabha Community Ground, Ramgarh',
          latitude: 27.2564,
          longitude: 75.1743,
          status: 'Under Investigation',
          resolutionNote: 'Assigned to Sikar District Audit team for measurement verification.',
          resolvedByName: auditorUser?.name || 'Dr. Sunita Sharma',
          isDemoData: true,
        },
      },
      { upsert: true }
    );

    await AuditAction.findOneAndUpdate(
      { actionId: 'ACT-2026-0001' },
      {
        $set: {
          actionId: 'ACT-2026-0001',
          project: p3._id,
          projectId: p3.projectId,
          actionType: 'Clarification Requested',
          status: 'Awaiting Official Response',
          riskScoreSnapshot: 76,
          summary: 'Submit MB measurement records for 82.8% spend vs 38% tank staging progress',
          details:
            'Automated financial rule detected +44.8 point expenditure-to-progress variance alongside citizen grievance CMP-2026-0001. Freeze final tranche pending explanation.',
          requestedBy: (auditorUser || owner)._id,
          requestedByName: auditorUser?.name || 'Dr. Sunita Sharma',
          requestedByRole: 'auditor',
          isDemoData: true,
        },
      },
      { upsert: true }
    );
  }

  if (p1) {
    await Complaint.findOneAndUpdate(
      { complaintId: 'CMP-2026-0002' },
      {
        $set: {
          complaintId: 'CMP-2026-0002',
          project: p1._id,
          projectId: p1.projectId,
          citizenName: 'Kamlesh Sharma',
          category: 'Quality Defect',
          description: 'Side drain kerb joints at chainage 0+850 required additional cement pointing.',
          locationNote: 'Chainage 0+850, Kheri School Junction',
          latitude: 26.8321,
          longitude: 76.0482,
          status: 'Action Taken',
          resolutionNote: 'Contractor re-grouted 65m kerb section; verified via follow-up site photo.',
          resolvedByName: auditorUser?.name || 'Dr. Sunita Sharma',
          resolvedAt: new Date('2026-09-16'),
          isDemoData: true,
        },
      },
      { upsert: true }
    );
  }

  if (p9) {
    await AuditAction.findOneAndUpdate(
      { actionId: 'ACT-2026-0002' },
      {
        $set: {
          actionId: 'ACT-2026-0002',
          project: p9._id,
          projectId: p9.projectId,
          actionType: 'Flagged for Investigation',
          status: 'Open',
          riskScoreSnapshot: 62,
          summary: 'Inspect +185m GPS drift on Alwar Rural Road submission',
          details:
            'Submitted field photograph geotag falls outside the approved corridor radius; fresh RTK/drone geotagged re-capture ordered.',
          requestedBy: (auditorUser || owner)._id,
          requestedByName: auditorUser?.name || 'Dr. Sunita Sharma',
          requestedByRole: 'auditor',
          isDemoData: true,
        },
      },
      { upsert: true }
    );
  }

  const yr = new Date().getFullYear();
  await Promise.all([
    Counter.findOneAndUpdate(
      { _id: `CMP_${yr}` },
      { $max: { seq: 10 } },
      { upsert: true }
    ),
    Counter.findOneAndUpdate(
      { _id: `ACT_${yr}` },
      { $max: { seq: 10 } },
      { upsert: true }
    ),
  ]);

  await seedSiteDna({ manageConnection: false });

  console.log('=== NIGRANI — PHASE 2 DEMONSTRATION PROJECTS SEED COMPLETE ===');
  console.log(`Created: ${created}, Updated: ${updated} (Total demo projects: ${DEMO_PROJECTS.length})`);
  console.log('All seeded projects are labeled as DEMONSTRATION DATA (isDemoData: true).');

  if (manageConnection) {
    await disconnectDB();
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (path.resolve(process.argv[1] || '') === currentFile) {
  seedPhase2().catch(async (err) => {
    console.error('Failed to seed Phase 2 demonstration projects:', err);
    await disconnectDB();
    process.exit(1);
  });
}
