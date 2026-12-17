import { Router } from 'express';
import {
  getAdminDashboard,
  getUserById,
  listActivityLogs,
  listUsers,
  updateUser,
} from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminUpdateUserSchema,
  listActivityLogsQuerySchema,
  listUsersQuerySchema,
  userIdParamSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/dashboard', getAdminDashboard);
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
