import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env, isSmtpConfigured, isDemoAuthEnabled } from '../config/env.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { OtpChallenge } from '../models/OtpChallenge.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { extractRequestContext, recordActivity } from '../services/activityLog.service.js';
import {
  sendLoginOtpEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/email.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  generateOpaqueToken,
  hashToken,
  parseDurationMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

export const REFRESH_COOKIE_NAME = 'nigrani_refresh';

function getRefreshCookieOptions() {
  const sameSite = env.COOKIE_SAME_SITE || (env.NODE_ENV === 'production' ? 'none' : 'lax');
  return {
    httpOnly: true,
    sameSite,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    path: '/api/auth',
    maxAge: parseDurationMs(env.JWT_REFRESH_EXPIRES_IN),
  };
}

function clearRefreshCookie(res) {
  const sameSite = env.COOKIE_SAME_SITE || (env.NODE_ENV === 'production' ? 'none' : 'lax');
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    path: '/api/auth',
  });
}

async function createUserSession(user, req) {
  const { ipAddress, userAgent } = extractRequestContext(req);
  const familyId = crypto.randomUUID();
  const refreshMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN);
  const sessionId = new mongoose.Types.ObjectId();

  const refreshToken = signRefreshToken(user, sessionId, familyId);
  const accessToken = signAccessToken(user);

  const session = await Session.create({
    _id: sessionId,
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    familyId,
    userAgent: userAgent || 'Unknown Client',
    ipAddress,
    expiresAt: new Date(Date.now() + refreshMs),
    lastUsedAt: new Date(),
  });

  return { accessToken, refreshToken, session };
}

export const getAuthConfig = asyncHandler(async (_req, res) => {
  const resendReady = Boolean(env.RESEND_API_KEY?.trim());
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authentication capabilities',
    data: {
      otpEnabled: resendReady,
      resendConfigured: resendReady,
      demoAuthEnabled: isDemoAuthEnabled,
      smtpConfigured: isSmtpConfigured,
    },
  });
});

export const register = asyncHandler(async (req, res) => {
  if (Boolean(env.RESEND_API_KEY?.trim()) && env.NODE_ENV !== 'test') {
    throw new AppError(410, 'OTP_REGISTRATION_REQUIRED', 'Use the email code flow to create a verified account.');
  }
  const {
    name,
    email,
    password,
    role,
    department,
    designation,
    phone,
    assignedDistricts,
    assignedPanchayats,
  } = req.body;

  if ((role === 'official' || role === 'auditor') && !department.trim()) {
    throw new AppError(400, 'DEPARTMENT_REQUIRED', 'Department is required for official and auditor registration');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const requiresApproval = role === 'official' || role === 'auditor';
  const accountStatus = requiresApproval ? 'pending' : 'active';

  const verificationToken = generateOpaqueToken(24);

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    department,
    designation,
    phone,
    assignedDistricts,
    assignedPanchayats,
    accountStatus,
    emailVerified: false,
    emailVerificationTokenHash: hashToken(verificationToken),
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  let emailDelivery = { sent: false, configured: isSmtpConfigured };
  if (isSmtpConfigured) {
    try {
      emailDelivery = await sendVerificationEmail({
        to: user.email,
        name: user.name,
        verificationToken,
      });
    } catch (err) {
      emailDelivery = { sent: false, configured: true, error: err.message };
    }
  }

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: 'AUTH_REGISTER',
    entityType: 'User',
    entityId: user._id,
    description: requiresApproval
      ? `Registered as ${role}; pending administrator approval`
      : `Registered citizen account`,
    metadata: { role, accountStatus, department },
    req,
  });

  if (requiresApproval) {
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Registration submitted. An administrator must approve your account before you can sign in.',
      data: {
        user: user.toJSON(),
        requiresApproval: true,
        emailDelivery,
      },
    });
  }

  const { accessToken, refreshToken, session } = await createUserSession(user, req);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered and signed in',
    data: {
      accessToken,
      user: user.toJSON(),
      session: {
        id: session._id,
        expiresAt: session.expiresAt,
      },
      requiresApproval: false,
      emailDelivery,
    },
  });
});

function hashEmailOtp(email, otp) {
  return crypto
    .createHmac('sha256', env.JWT_REFRESH_SECRET)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest('hex');
}

export const requestOtp = asyncHandler(async (req, res) => {
  const { email, purpose } = req.body;
  const existingChallenge = await OtpChallenge.findOne({ email, purpose });
  if (existingChallenge && Date.now() - existingChallenge.lastSentAt.getTime() < 30_000) {
    const waitSeconds = Math.max(1, Math.ceil((30_000 - (Date.now() - existingChallenge.lastSentAt.getTime())) / 1000));
    throw new AppError(429, 'OTP_COOLDOWN', `Wait ${waitSeconds} seconds before requesting another code.`);
  }

  const user = await User.findOne({ email });
  if (purpose === 'register' && user) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }
  if (purpose === 'login') {
    if (!user) {
      throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'No account found with that email. Create an account first or use a Judge/Author ID.');
    }
    if (user.accountStatus === 'pending') {
      throw new AppError(403, 'ACCOUNT_PENDING_APPROVAL', 'Your account is pending administrator approval.');
    }
    if (user.accountStatus === 'suspended') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended by an administrator.');
    }
    if (user.accountStatus === 'rejected') {
      throw new AppError(403, 'ACCOUNT_REJECTED', 'Your account registration was declined by an administrator.');
    }
  }

  const otp = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const challenge = await OtpChallenge.findOneAndUpdate(
    { email, purpose },
    {
      $set: {
        otpHash: hashEmailOtp(email, otp),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        lastSentAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  try {
    await sendLoginOtpEmail({ to: email, name: user?.name, otp, purpose });
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challenge._id });
    if (error.code === 'EMAIL_PROVIDER_NOT_CONFIGURED') {
      throw new AppError(503, error.code, error.message);
    }
    throw new AppError(
      503,
      'EMAIL_DELIVERY_FAILED',
      error.message || 'We could not send the code. Check the Resend configuration and try again.'
    );
  }

  return sendSuccess(res, {
    message: 'A 6-digit verification code has been sent via Resend. It expires in 10 minutes.',
    data: {
      sent: true,
      expiresInSeconds: 600,
      cooldownSeconds: 30,
      provider: 'resend',
    },
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp, purpose, registration } = req.body;
  const challenge = await OtpChallenge.findOne({
    email,
    purpose,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: 5 },
  });

  if (!challenge) {
    throw new AppError(400, 'OTP_INVALID_OR_EXPIRED', 'That code is invalid or expired. Request a new one.');
  }

  const submittedHash = hashEmailOtp(email, otp);
  const matches = crypto.timingSafeEqual(
    Buffer.from(challenge.otpHash, 'hex'),
    Buffer.from(submittedHash, 'hex')
  );
  if (!matches) {
    await OtpChallenge.updateOne(
      { _id: challenge._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } }
    );
    throw new AppError(400, 'OTP_INVALID', 'The code did not match. Check it and try again.');
  }

  let user;
  if (purpose === 'register') {
    if (!registration) {
      throw new AppError(400, 'REGISTRATION_REQUIRED', 'Complete the registration details before verifying the code.');
    }
    if ((registration.role === 'official' || registration.role === 'auditor') && !registration.department.trim()) {
      throw new AppError(400, 'DEPARTMENT_REQUIRED', 'Department is required for official and auditor registration.');
    }
    if (await User.exists({ email })) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }
  } else {
    user = await User.findOne({ email });
    if (!user || user.accountStatus !== 'active') {
      throw new AppError(401, 'INVALID_OTP_LOGIN', 'The code is invalid or the account is not active.');
    }
  }

  const consumed = await OtpChallenge.findOneAndDelete({
    _id: challenge._id,
    otpHash: challenge.otpHash,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: 5 },
  });
  if (!consumed) {
    throw new AppError(400, 'OTP_ALREADY_USED', 'That code has already been used. Request a new one.');
  }

  if (purpose === 'register') {
    const passwordHash = await bcrypt.hash(registration.password, 12);
    const requiresApproval = registration.role === 'official' || registration.role === 'auditor';
    try {
      user = await User.create({
        name: registration.name,
        email,
        passwordHash,
        role: registration.role,
        department: registration.department,
        designation: registration.designation,
        phone: registration.phone,
        assignedDistricts: registration.assignedDistricts,
        assignedPanchayats: registration.assignedPanchayats,
        accountStatus: requiresApproval ? 'pending' : 'active',
        emailVerified: true,
      });
    } catch (error) {
      if (error.code === 11000) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
      }
      throw error;
    }

    await recordActivity({
      userId: user._id,
      actorRole: user.role,
      action: 'AUTH_REGISTER',
      entityType: 'User',
      entityId: user._id,
      description: requiresApproval
        ? `Registered as ${user.role}; pending administrator approval`
        : 'Registered citizen account after email OTP verification',
      metadata: { role: user.role, accountStatus: user.accountStatus, department: user.department },
      req,
    });

    if (requiresApproval) {
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Email verified. Your account is waiting for administrator approval.',
        data: { user: user.toJSON(), requiresApproval: true },
      });
    }
  }

  user.lastLoginAt = new Date();
  await user.save();
  const { accessToken, refreshToken, session } = await createUserSession(user, req);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: purpose === 'register' ? 'AUTH_REGISTER_LOGIN' : 'AUTH_LOGIN_OTP',
    entityType: 'Session',
    entityId: session._id,
    description: purpose === 'register' ? 'Registered and signed in after email OTP verification' : 'Signed in with email OTP',
    req,
  });

  return sendSuccess(res, {
    statusCode: purpose === 'register' ? 201 : 200,
    message: purpose === 'register' ? 'Email verified and account created.' : 'Signed in with email code.',
    data: {
      accessToken,
      user: user.toJSON(),
      session: { id: session._id, expiresAt: session.expiresAt },
      requiresApproval: false,
    },
  });
});

export const demoLogin = asyncHandler(async (req, res) => {
  if (!isDemoAuthEnabled) {
    throw new AppError(404, 'DEMO_ACCESS_DISABLED', 'Author and Judge demo access is not enabled on this deployment.');
  }

  const accessId = String(req.body?.accessId || '').trim().toUpperCase();
  if (!/^(AUTHOR|JUDGE)-[A-Z0-9-]{4,48}$/.test(accessId)) {
    throw new AppError(400, 'INVALID_DEMO_ID', 'Enter a valid Author ID or Judge ID.');
  }

  const user = await User.findOne({ demoAccessId: accessId, isDemoAccount: true, accountStatus: 'active' });
  if (!user) {
    throw new AppError(401, 'INVALID_DEMO_ID', 'That Author or Judge ID is not active. Seed demo accounts or create a profile first.');
  }

  user.lastLoginAt = new Date();
  await user.save();
  const { accessToken, refreshToken, session } = await createUserSession(user, req);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: 'DEMO_LOGIN',
    entityType: 'Session',
    entityId: session._id,
    description: `Started judge demonstration session as ${user.role}`,
    metadata: { demoAccessId: accessId },
    req,
  });

  return sendSuccess(res, {
    message: 'Judge demonstration session started.',
    data: {
      accessToken,
      user: user.toJSON(),
      session: { id: session._id, expiresAt: session.expiresAt },
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await recordActivity({
      actorRole: 'anonymous',
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'User',
      description: 'Failed login attempt for unknown email',
      metadata: { email },
      req,
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    await recordActivity({
      userId: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'User',
      entityId: user._id,
      description: 'Failed login attempt due to incorrect password',
      req,
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.accountStatus === 'pending') {
    throw new AppError(
      403,
      'ACCOUNT_PENDING_APPROVAL',
      'Your account is pending administrator approval. Please check back once approved.'
    );
  }
  if (user.accountStatus === 'suspended') {
    throw new AppError(
      403,
      'ACCOUNT_SUSPENDED',
      'Your account has been suspended. Contact an administrator for assistance.'
    );
  }
  if (user.accountStatus === 'rejected') {
    throw new AppError(
      403,
      'ACCOUNT_REJECTED',
      'Your account registration was declined by an administrator.'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { accessToken, refreshToken, session } = await createUserSession(user, req);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: 'AUTH_LOGIN',
    entityType: 'Session',
    entityId: session._id,
    description: 'Signed in successfully',
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Signed in successfully',
    data: {
      accessToken,
      user: user.toJSON(),
      session: {
        id: session._id,
        expiresAt: session.expiresAt,
      },
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  if (!rawToken) {
    throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token is missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawToken);
  } catch {
    clearRefreshCookie(res);
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
  }

  const session = await Session.findById(decoded.sid);
  if (!session) {
    clearRefreshCookie(res);
    throw new AppError(401, 'SESSION_NOT_FOUND', 'Session no longer exists');
  }

  const incomingHash = hashToken(rawToken);
  if (session.revokedAt || session.tokenHash !== incomingHash) {
    await Session.updateMany(
      { familyId: session.familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: 'Refresh token reuse detected' } }
    );
    clearRefreshCookie(res);
    await recordActivity({
      userId: session.userId,
      actorRole: 'system',
      action: 'SECURITY_TOKEN_REUSE_DETECTED',
      entityType: 'Session',
      entityId: session._id,
      description: 'Revoked refresh token family after replay detection',
      req,
    });
    throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Session invalidated due to token reuse');
  }

  if (session.expiresAt <= new Date()) {
    session.revokedAt = new Date();
    session.revokeReason = 'Expired';
    await session.save();
    clearRefreshCookie(res);
    throw new AppError(401, 'SESSION_EXPIRED', 'Session has expired. Please sign in again.');
  }

  const user = await User.findById(session.userId);
  if (!user || user.accountStatus !== 'active') {
    session.revokedAt = new Date();
    session.revokeReason = 'User inactive';
    await session.save();
    clearRefreshCookie(res);
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Account is not active');
  }

  const refreshMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN);
  const newRefreshToken = signRefreshToken(user, session._id, session.familyId);
  session.tokenHash = hashToken(newRefreshToken);
  session.lastUsedAt = new Date();
  session.expiresAt = new Date(Date.now() + refreshMs);
  await session.save();

  const accessToken = signAccessToken(user);
  res.cookie(REFRESH_COOKIE_NAME, newRefreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Session refreshed',
    data: {
      accessToken,
      user: user.toJSON(),
      session: {
        id: session._id,
        expiresAt: session.expiresAt,
      },
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  if (rawToken) {
    try {
      const decoded = verifyRefreshToken(rawToken);
      const session = await Session.findById(decoded.sid);
      if (session && !session.revokedAt) {
        session.revokedAt = new Date();
        session.revokeReason = 'User logout';
        await session.save();

        await recordActivity({
          userId: session.userId,
          actorRole: 'user',
          action: 'AUTH_LOGOUT',
          entityType: 'Session',
          entityId: session._id,
          description: 'Signed out of active session',
          req,
        });
      }
    } catch {
      // Clear cookie even if token expired or malformed
    }
  }

  clearRefreshCookie(res);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Signed out successfully',
    data: null,
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  const result = await Session.updateMany(
    { userId: req.user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: 'Logout all devices' } }
  );

  clearRefreshCookie(res);

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'AUTH_LOGOUT_ALL',
    entityType: 'User',
    entityId: req.user._id,
    description: `Revoked ${result.modifiedCount} active session(s)`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'All sessions have been signed out',
    data: { revokedCount: result.modifiedCount },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const activeSessions = await Session.countDocuments({
    userId: req.user._id,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Current user profile',
    data: {
      user: req.user.toJSON(),
      activeSessions,
      smtpConfigured: isSmtpConfigured,
    },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'phone', 'department', 'designation'];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: req.user._id,
    description: 'Updated profile details',
    metadata: { fields: Object.keys(updates) },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile updated',
    data: { user: updatedUser.toJSON() },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (currentPassword === newPassword) {
    throw new AppError(400, 'PASSWORD_UNCHANGED', 'New password must be different from current password');
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  let currentSessionId = null;
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (rawToken) {
    try {
      currentSessionId = verifyRefreshToken(rawToken).sid;
    } catch {
      currentSessionId = null;
    }
  }

  const revokeFilter = { userId: req.user._id, revokedAt: null };
  if (currentSessionId) {
    revokeFilter._id = { $ne: currentSessionId };
  }
  await Session.updateMany(revokeFilter, {
    $set: { revokedAt: new Date(), revokeReason: 'Password changed' },
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: req.user._id,
    description: 'Changed account password',
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password updated successfully',
    data: null,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  let emailDelivery = { sent: false, configured: isSmtpConfigured };

  if (user && user.accountStatus === 'active') {
    const rawToken = generateOpaqueToken(24);
    user.passwordResetTokenHash = hashToken(rawToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    if (isSmtpConfigured) {
      try {
        emailDelivery = await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetToken: rawToken,
        });
      } catch (err) {
        emailDelivery = { sent: false, configured: true, error: err.message };
      }
    }

    await recordActivity({
      userId: user._id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user._id,
      description: 'Requested password reset token',
      metadata: { smtpConfigured: isSmtpConfigured, emailSent: emailDelivery.sent },
      req,
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: isSmtpConfigured
      ? 'If an active account exists for this email, a password reset link has been sent.'
      : 'SMTP email delivery is not configured on this server. Contact an administrator or configure SMTP settings in backend/.env to send reset emails.',
    data: {
      smtpConfigured: isSmtpConfigured,
      emailSent: emailDelivery.sent,
    },
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +passwordResetTokenHash');

  if (!user) {
    throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'Password reset token is invalid or has expired');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: 'Password reset' } }
  );

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_RESET_COMPLETED',
    entityType: 'User',
    entityId: user._id,
    description: 'Completed password reset via reset token',
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password has been reset. You can now sign in with your new password.',
    data: null,
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select('+emailVerificationTokenHash');

  if (!user) {
    throw new AppError(400, 'INVALID_VERIFICATION_TOKEN', 'Verification token is invalid or has expired');
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpiresAt = null;
  await user.save();

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: 'EMAIL_VERIFIED',
    entityType: 'User',
    entityId: user._id,
    description: 'Verified account email address',
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Email address verified successfully',
    data: { user: user.toJSON() },
  });
});

export const getSessions = asyncHandler(async (req, res) => {
  let currentSessionId = null;
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (rawToken) {
    try {
      currentSessionId = verifyRefreshToken(rawToken).sid;
    } catch {
      currentSessionId = null;
    }
  }

  const sessions = await Session.find({
    userId: req.user._id,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1 })
    .lean();

  const sanitized = sessions.map((session) => ({
    id: session._id,
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
    lastUsedAt: session.lastUsedAt,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    isCurrent: currentSessionId ? session._id.toString() === currentSessionId : false,
  }));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Active sessions retrieved',
    data: { sessions: sanitized },
  });
});

export const revokeSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.validated.params;
  const session = await Session.findOne({ _id: sessionId, userId: req.user._id });

  if (!session) {
    throw new AppError(404, 'SESSION_NOT_FOUND', 'Session not found');
  }

  if (!session.revokedAt) {
    session.revokedAt = new Date();
    session.revokeReason = 'Revoked by user';
    await session.save();
  }

  let currentSessionId = null;
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (rawToken) {
    try {
      currentSessionId = verifyRefreshToken(rawToken).sid;
    } catch {
      currentSessionId = null;
    }
  }

  if (currentSessionId && currentSessionId === session._id.toString()) {
    clearRefreshCookie(res);
  }

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'SESSION_REVOKED',
    entityType: 'Session',
    entityId: session._id,
    description: 'Revoked active login session',
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Session revoked',
    data: { sessionId: session._id },
  });
});

export const getMyActivity = asyncHandler(async (req, res) => {
  const { page, limit } = req.validated.query;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    ActivityLog.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments({ userId: req.user._id }),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'User activity history retrieved',
    data: { logs: items },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});
