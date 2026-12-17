import { Contractor } from '../models/Contractor.js';
import { Panchayat } from '../models/Panchayat.js';
import { recordActivity } from '../services/activityLog.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listPanchayats = asyncHandler(async (req, res) => {
  const { district, search } = req.query;
  const filter = {};
  if (district) {
    filter.district = new RegExp(`^${String(district).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (search) {
    const regex = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { block: regex }, { district: regex }, { code: regex }];
  }

  const panchayats = await Panchayat.find(filter).sort({ district: 1, name: 1 }).limit(100).lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Panchayats retrieved',
    data: { panchayats },
  });
});

export const createPanchayat = asyncHandler(async (req, res) => {
  const { name, code, block, district, state, population, latitude, longitude } = req.body;

  const existing = await Panchayat.findOne({
    name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    block: new RegExp(`^${block.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    district: new RegExp(`^${district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  });
  if (existing) {
    throw new AppError(409, 'PANCHAYAT_EXISTS', 'This Gram Panchayat already exists in the selected block and district');
  }

  const panchayat = await Panchayat.create({
    name,
    ...(code ? { code: code.toUpperCase() } : {}),
    block,
    district,
    state,
    population,
    centerCoordinates: {
      type: 'Point',
      coordinates: [longitude, latitude],
    },
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PANCHAYAT_CREATED',
    entityType: 'Panchayat',
    entityId: panchayat._id,
    description: `Registered Gram Panchayat ${panchayat.name} (${panchayat.district})`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Gram Panchayat registered',
    data: { panchayat },
  });
});

export const listContractors = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = {};
  if (search) {
    const regex = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { registrationNumber: regex }, { contactPerson: regex }];
  }

  const contractors = await Contractor.find(filter).sort({ name: 1 }).limit(100).lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contractors retrieved',
    data: { contractors },
  });
});

export const createContractor = asyncHandler(async (req, res) => {
  const { name, registrationNumber, contactPerson, phone, email, address } = req.body;

  if (registrationNumber) {
    const existing = await Contractor.findOne({ registrationNumber: registrationNumber.toUpperCase() });
    if (existing) {
      throw new AppError(409, 'CONTRACTOR_EXISTS', 'Contractor with this registration number already exists');
    }
  }

  const contractor = await Contractor.create({
    name,
    ...(registrationNumber ? { registrationNumber: registrationNumber.toUpperCase() } : {}),
    contactPerson,
    phone,
    email,
    address,
    createdBy: req.user._id,
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'CONTRACTOR_CREATED',
    entityType: 'Contractor',
    entityId: contractor._id,
    description: `Added contractor ${contractor.name}`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Contractor added',
    data: { contractor },
  });
});
