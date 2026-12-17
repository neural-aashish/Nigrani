import { Router } from 'express';
import {
  createComplaint,
  listComplaints,
  resolveComplaint,
} from '../controllers/complaint.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createComplaintSchema,
  resolveComplaintSchema,
} from '../validators/stageWorkflow.validator.js';

const router = Router();

router.get('/', optionalAuthenticate, listComplaints);
router.post('/', optionalAuthenticate, validate(createComplaintSchema), createComplaint);
router.patch(
  '/:complaintId/resolve',
  authenticate,
  authorize('auditor', 'admin'),
  validate(resolveComplaintSchema),
  resolveComplaint
);

export default router;
