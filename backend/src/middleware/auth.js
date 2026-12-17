import { User } from '../models/User.js';
import { AppError } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Access token has expired');
    }
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new AppError(401, 'USER_NOT_FOUND', 'User account no longer exists');
  }

  if (user.accountStatus !== 'active') {
    throw new AppError(
      403,
      'ACCOUNT_INACTIVE',
      `Account is currently ${user.accountStatus}. Contact an administrator for access.`
    );
  }

  req.user = user;
  req.auth = decoded;
  return next();
});

export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);
    if (user && user.accountStatus === 'active') {
      req.user = user;
      req.auth = decoded;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }

  return next();
});

export function authorize(...allowedRoles) {
  let allowDemoAdmin = false;
  let roles = allowedRoles;
  if (allowedRoles[0] && typeof allowedRoles[0] === 'object' && !Array.isArray(allowedRoles[0])) {
    allowDemoAdmin = Boolean(allowedRoles[0].allowDemoAdmin);
    roles = allowedRoles.slice(1);
  }

  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    if (!allowDemoAdmin && req.user.isDemoAccount && req.user.role === 'admin' && roles.includes('admin')) {
      return next(new AppError(403, 'DEMO_ADMIN_RESTRICTED', 'Demo administrators can manage judge demo accounts only.'));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role '${req.user.role}' is not authorized to perform this action`
        )
      );
    }

    return next();
  };
}
