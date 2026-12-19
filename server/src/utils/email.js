import { AppError } from './AppError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

export function isValidEmail(value) {
  const email = normalizeEmail(value);
  if (!email || email.length > 254) return false;
  if (!EMAIL_PATTERN.test(email)) return false;
  const [local, domain] = email.split('@');
  if (!local || local.length > 64 || !domain) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;
  return true;
}

export function assertEmail(value) {
  const email = normalizeEmail(value);
  if (!email) {
    throw new AppError('Enter your email address.', 422, 'INVALID_EMAIL', {
      email: 'Enter your email address.',
    });
  }
  if (!isValidEmail(email)) {
    throw new AppError('Enter a valid email address.', 422, 'INVALID_EMAIL', {
      email: 'Enter a valid email address.',
    });
  }
  return email;
}

export function maskEmail(value) {
  const email = normalizeEmail(value);
  const at = email.indexOf('@');
  if (at <= 0) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(1, local.length - visible.length))}@${domain}`;
}
