import { Router } from 'express';
import {
  createCaptureChallenge,
  getProjectSiteDna,
  listSiteDnaOverview,
  registerSiteDnaBaseline,
  reviewSiteDnaInspection,
  submitSiteDnaInspection,
} from '../controllers/sitedna.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createSiteDnaBaselineSchema,
  generateChallengeSchema,
  reviewSiteDnaInspectionSchema,
  siteDnaInspectionParamSchema,
  siteDnaProjectParamSchema,
  submitSiteDnaInspectionSchema,
} from '../validators/sitedna.validator.js';

const router = Router();

router.get('/', optionalAuthenticate, listSiteDnaOverview);
router.get(
  '/project/:projectId',
  optionalAuthenticate,
  validate(siteDnaProjectParamSchema, 'params'),
  getProjectSiteDna
);
router.post(
  '/project/:projectId/baseline',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(siteDnaProjectParamSchema, 'params'),
  validate(createSiteDnaBaselineSchema),
  registerSiteDnaBaseline
);
router.post(
  '/project/:projectId/challenge',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(siteDnaProjectParamSchema, 'params'),
  validate(generateChallengeSchema),
  createCaptureChallenge
);
router.post(
  '/project/:projectId/inspections',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(siteDnaProjectParamSchema, 'params'),
  validate(submitSiteDnaInspectionSchema),
  submitSiteDnaInspection
);
router.patch(
  '/inspections/:inspectionId/review',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'auditor', 'admin'),
  validate(siteDnaInspectionParamSchema, 'params'),
  validate(reviewSiteDnaInspectionSchema),
  reviewSiteDnaInspection
);

export default router;
