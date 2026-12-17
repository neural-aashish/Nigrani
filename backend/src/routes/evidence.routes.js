import { Router } from 'express';
import {
  createEvidence,
  listEvidence,
  reviewEvidence,
} from '../controllers/evidence.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createEvidenceSchema,
  evidenceIdParamSchema,
  listEvidenceQuerySchema,
  reviewEvidenceSchema,
} from '../validators/evidence.validator.js';

const router = Router();

router.get('/', optionalAuthenticate, validate(listEvidenceQuerySchema, 'query'), listEvidence);
router.post(
  '/',
  authenticate,
  authorize('official', 'auditor', 'admin'),
  validate(createEvidenceSchema),
  createEvidence
);
router.patch(
  '/:id/review',
  authenticate,
  authorize('auditor', 'admin'),
  validate(evidenceIdParamSchema, 'params'),
  validate(reviewEvidenceSchema),
  reviewEvidence
);

export default router;
