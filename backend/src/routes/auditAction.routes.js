import { Router } from 'express';
import {
  createAuditAction,
  listAuditActions,
  resolveAuditAction,
  respondToAuditAction,
} from '../controllers/auditAction.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createAuditActionSchema,
  resolveAuditActionSchema,
  respondAuditActionSchema,
} from '../validators/stageWorkflow.validator.js';

const router = Router();

router.get('/', optionalAuthenticate, listAuditActions);
router.post(
  '/',
  authenticate,
  authorize('auditor', 'admin'),
  validate(createAuditActionSchema),
  createAuditAction
);
router.patch(
  '/:actionId/respond',
  authenticate,
  authorize('official', 'admin'),
  validate(respondAuditActionSchema),
  respondToAuditAction
);
router.patch(
  '/:actionId/resolve',
  authenticate,
  authorize('auditor', 'admin'),
  validate(resolveAuditActionSchema),
  resolveAuditAction
);

export default router;
