import { Router } from 'express';
import {
  checkDuplicatePhoto,
  createEvidence,
  listEvidence,
  reviewEvidence,
  verifyAndUploadEvidence,
} from '../controllers/evidence.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  checkDuplicateSchema,
  createEvidenceSchema,
  evidenceIdParamSchema,
  listEvidenceQuerySchema,
  reviewEvidenceSchema,
  verifyUploadEvidenceSchema,
} from '../validators/evidence.validator.js';

const router = Router();

router.get('/', optionalAuthenticate, validate(listEvidenceQuerySchema, 'query'), listEvidence);
router.post(
  '/',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(createEvidenceSchema),
  createEvidence
);
router.post(
  '/check-duplicate',
  authenticate,
  validate(checkDuplicateSchema),
  checkDuplicatePhoto
);
router.post(
  '/verify-upload',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(verifyUploadEvidenceSchema),
  verifyAndUploadEvidence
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
