import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import config from '../config/env.js';
import { AppError } from './AppError.js';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, type: 'access', ver: user.tokenVersion || 0 },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

export function signRegistrationToken(email) {
  return jwt.sign(
    { email, type: 'registration' },
    config.jwtSecret,
    { expiresIn: config.registrationTokenExpiresIn }
  );
}

export function verifyToken(token, expectedType = 'access') {
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.type !== expectedType) {
      throw new AppError('This session is not valid for that action.', 401, 'INVALID_TOKEN');
    }
    return payload;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      error.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again.' : 'Invalid session. Please sign in again.',
      401,
      'INVALID_TOKEN'
    );
  }
}

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function hashOtp(code) {
  return crypto.createHash('sha256').update(`${code}:${config.otpPepper}`).digest('hex');
}

export function safeCompare(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

export function generateOtp() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

export function randomFileName(extension = 'webp') {
  return `${crypto.randomBytes(18).toString('hex')}.${extension}`;
}
