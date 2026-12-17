import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  getMe,
  getMyActivity,
  getSessions,
  login,
  logout,
  logoutAll,
  refresh,
  register,
  resetPassword,
  revokeSession,
  updateMe,
  verifyEmail,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  paginationQuerySchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/refresh', authLimiter, validate(refreshSchema), refresh);
router.post('/logout', logout);
router.post('/logout-all', authenticate, logoutAll);

router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), verifyEmail);

router.get('/me', authenticate, getMe);
router.put('/me', authenticate, validate(updateProfileSchema), updateMe);
router.post('/change-password', authenticate, validate(changePasswordSchema), changePassword);

router.get('/sessions', authenticate, getSessions);
router.delete(
  '/sessions/:sessionId',
  authenticate,
  validate(sessionIdParamSchema, 'params'),
  revokeSession
);

router.get('/activity', authenticate, validate(paginationQuerySchema, 'query'), getMyActivity);

export default router;
