import { Router } from 'express';
import {
  createDroneProvider,
  createDroneRequest,
  listDroneProviders,
  listDroneRequests,
  updateDroneRequestStatus,
} from '../controllers/drone.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createDroneProviderSchema,
  createDroneRequestSchema,
  droneRequestParamSchema,
  listDroneProvidersQuerySchema,
  updateDroneRequestSchema,
} from '../validators/drone.validator.js';

const router = Router();

router.get('/', validate(listDroneProvidersQuerySchema, 'query'), listDroneProviders);
router.post(
  '/',
  authenticate,
  authorize('official', 'auditor', 'admin'),
  validate(createDroneProviderSchema),
  createDroneProvider
);
router.get('/requests', authenticate, listDroneRequests);
router.post('/requests', authenticate, validate(createDroneRequestSchema), createDroneRequest);
router.patch(
  '/requests/:id',
  authenticate,
  validate(droneRequestParamSchema, 'params'),
  validate(updateDroneRequestSchema),
  updateDroneRequestStatus
);

export default router;
