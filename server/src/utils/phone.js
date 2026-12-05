import { AppError } from './AppError.js';

/**
 * Normalises all accepted Nigerian mobile formats to E.164 (+234...).
 * Accepted: +2348012345678, 2348012345678, 08012345678,
 * and spacing/hyphen variants of those.
 */
export function normalizeNigerianPhone(input) {
  if (typeof input !== 'string') return null;
  let digits = input.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;

  let national;
  if (digits.startsWith('234')) {
    national = digits.slice(3);
  } else if (digits.startsWith('0')) {
    national = digits.slice(1);
  } else if (digits.length === 10) {
    national = digits;
  } else {
    return null;
  }

  // Nigerian mobile numbers use 070/071/080/081/090/091 prefixes.
  if (!/^[789][01]\d{8}$/.test(national)) return null;
  return `+234${national}`;
}

export function isValidNigerianPhone(input) {
  return normalizeNigerianPhone(input) !== null;
}

export function assertNigerianPhone(input) {
  const phone = normalizeNigerianPhone(input);
  if (!phone) {
    throw new AppError(
      'Enter a valid Nigerian mobile number, for example 0801 234 5678.',
      422,
      'INVALID_PHONE',
      { phone: 'Only Nigerian mobile numbers are accepted.' }
    );
  }
  return phone;
}

export function formatPhoneDisplay(phone) {
  const national = String(phone || '').replace('+234', '');
  if (national.length !== 10) return phone;
  return `+234 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

export function maskPhone(phone) {
  const national = String(phone || '').replace('+234', '');
  if (national.length !== 10) return 'your phone number';
  return `+234 ${national.slice(0, 2)}x xxx xx${national.slice(8)}`;
}
