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
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(createDroneProviderSchema),
  createDroneProvider
);
router.get(
  '/requests',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  listDroneRequests
);
router.post(
  '/requests',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(createDroneRequestSchema),
  createDroneRequest
);
router.patch(
  '/requests/:id',
  authenticate,
  authorize({ allowDemoAdmin: true }, 'official', 'auditor', 'admin'),
  validate(droneRequestParamSchema, 'params'),
  validate(updateDroneRequestSchema),
  updateDroneRequestStatus
);

export default router;
