import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { extractBearerToken, verifyToken } from '../utils/tokens.js';

async function resolveAuthenticatedUser(token) {
  if (!token) throw new AppError('Please sign in to continue.', 401, 'UNAUTHENTICATED');

  const payload = verifyToken(token, 'access');
  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || user.status === 'deleted') {
    throw new AppError('This account no longer exists.', 401, 'ACCOUNT_NOT_FOUND');
  }

  if ((payload.ver || 0) !== (user.tokenVersion || 0)) {
    throw new AppError('Your session is no longer valid. Please sign in again.', 401, 'SESSION_REVOKED');
  }

  if (user.status === 'suspended' && user.suspendedUntil && user.suspendedUntil <= new Date()) {
    user.status = 'active';
    user.statusReason = null;
    user.suspendedUntil = null;
    await user.save();
  }

  if (user.status === 'banned') {
    throw new AppError('Your account has been permanently banned. Contact support if you believe this is a mistake.', 403, 'ACCOUNT_BANNED');
  }
  if (user.status === 'suspended') {
    throw new AppError(
      user.statusReason || 'Your account is temporarily suspended. Contact support for help.',
      403,
      'ACCOUNT_SUSPENDED'
    );
  }

  const now = new Date();
  if (!user.lastActiveAt || now - user.lastActiveAt > 120000) {
    User.updateOne({ _id: user._id }, { $set: { lastActiveAt: now } }).catch(() => {});
  }
  return { user, payload };
}

export async function authenticate(req, _res, next) {
  try {
    const { user, payload } = await resolveAuthenticatedUser(extractBearerToken(req));
    req.user = user;
    req.auth = payload;
    next();
  } catch (error) {
    next(error);
  }
}

// <img> tags cannot attach an Authorization header, so private community media
// may carry the member's access token as a query parameter. The API never
// caches these responses publicly.
export async function authenticateMedia(req, _res, next) {
  try {
    const token = extractBearerToken(req) || req.query?.token;
    const { user, payload } = await resolveAuthenticatedUser(token);
    req.user = user;
    req.auth = payload;
    next();
  } catch (error) {
    next(error);
  }
}

export async function authenticateRegistration(req, _res, next) {
  try {
    const token = extractBearerToken(req) || req.body?.registrationToken;
    if (!token) throw new AppError('Verify your email address to continue.', 401, 'REGISTRATION_TOKEN_REQUIRED');
    const payload = verifyToken(token, 'registration');
    req.registration = payload;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireOnboarding(req, _res, next) {
  if (!req.user?.onboardingComplete) {
    return next(new AppError('Complete your profile to access this feature.', 403, 'ONBOARDING_REQUIRED'));
  }
  next();
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') {
    return next(new AppError('You do not have permission to access this area.', 403, 'FORBIDDEN'));
  }
  next();
}
