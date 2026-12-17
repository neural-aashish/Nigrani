import { Router } from 'express';
import {
  getAdminDashboard,
  createDemoUser,
  deleteDemoUser,
  listDemoUsers,
  updateDemoUserStatus,
  getUserById,
  listActivityLogs,
  listUsers,
  updateUser,
} from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/apiResponse.js';
import {
  adminUpdateUserSchema,
  createDemoUserSchema,
  listActivityLogsQuerySchema,
  listUsersQuerySchema,
  updateDemoUserSchema,
  userIdParamSchema,
} from '../validators/admin.validator.js';

const router = Router();

function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') {
    return next(new AppError(403, 'FORBIDDEN', 'Administrator access is required.'));
  }
  return next();
}

function requireFullAdmin(req, _res, next) {
  if (req.user?.role !== 'admin' || req.user.isDemoAccount) {
    return next(new AppError(403, 'DEMO_ADMIN_RESTRICTED', 'Demo administrators can manage judge demo accounts only.'));
  }
  return next();
}

router.use(authenticate);

router.get('/dashboard', requireAdmin, getAdminDashboard);
router.get('/demo-users', requireAdmin, listDemoUsers);
router.post('/demo-users', requireAdmin, validate(createDemoUserSchema), createDemoUser);
router.patch(
  '/demo-users/:id',
  requireAdmin,
  validate(userIdParamSchema, 'params'),
  validate(updateDemoUserSchema),
  updateDemoUserStatus
);
router.delete(
  '/demo-users/:id',
  requireAdmin,
  validate(userIdParamSchema, 'params'),
  deleteDemoUser
);
router.use(requireFullAdmin);
router.get('/users', validate(listUsersQuerySchema, 'query'), listUsers);
router.get('/users/:id', validate(userIdParamSchema, 'params'), getUserById);
router.patch(
  '/users/:id',
  validate(userIdParamSchema, 'params'),
  validate(adminUpdateUserSchema),
  updateUser
);
router.get('/activity-logs', validate(listActivityLogsQuerySchema, 'query'), listActivityLogs);

export default router;
