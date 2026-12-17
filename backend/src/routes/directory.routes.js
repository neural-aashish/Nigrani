import { Router } from 'express';
import {
  createContractor,
  createPanchayat,
  listContractors,
  listPanchayats,
} from '../controllers/directory.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createContractorSchema, createPanchayatSchema } from '../validators/project.validator.js';

const router = Router();

router.get('/panchayats', listPanchayats);
router.post('/panchayats', authenticate, authorize('admin'), validate(createPanchayatSchema), createPanchayat);

router.get('/contractors', authenticate, listContractors);
router.post(
  '/contractors',
  authenticate,
  authorize('official', 'admin'),
  validate(createContractorSchema),
  createContractor
);

export default router;
