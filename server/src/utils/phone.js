import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { AppError } from './AppError.js';

function safeParse(value, defaultCountry) {
  try {
    return parsePhoneNumberFromString(value, defaultCountry);
  } catch {
    return null;
  }
}

/**
 * Parses E.164 numbers from every country, while still accepting the
 * Nigerian local formats the app supported before international launch.
 */
function parseInput(input) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (!value) return null;

  const digits = value.replace(/\D/g, '');
  if (!digits) return null;

  if (value.startsWith('+')) return safeParse(`+${digits}`);
  if (digits.startsWith('00')) return safeParse(`+${digits.slice(2)}`);
  if (digits.startsWith('234')) return safeParse(`+${digits}`);

  // Legacy Nigerian support: 0801... and 801... both become +234801...
  return safeParse(digits, 'NG');
}

export function normalizePhone(input) {
  const parsed = parseInput(input);
  return parsed?.isValid() ? parsed.number : null;
}

export function isValidPhone(input) {
  return normalizePhone(input) !== null;
}

export function assertPhoneNumber(input) {
  const phone = normalizePhone(input);
  if (!phone) {
    throw new AppError(
      'Enter a valid phone number, including your country code.',
      422,
      'INVALID_PHONE',
      { phone: 'Choose your country and enter a valid phone number.' }
    );
  }
  return phone;
}

export function formatPhoneDisplay(phone) {
  const parsed = safeParse(String(phone || '').trim());
  if (parsed?.isValid()) return parsed.formatInternational();
  return String(phone || '');
}

export function maskPhone(phone) {
  const parsed = safeParse(String(phone || '').trim());
  if (!parsed?.isValid()) return 'your phone number';

  const national = parsed.formatNational();
  const total = (national.match(/\d/g) || []).length;
  let seen = 0;
  const masked = national.replace(/\d/g, (digit) => {
    seen += 1;
    return seen <= 2 || seen > total - 2 ? digit : 'x';
  });
  return `+${parsed.countryCallingCode} ${masked}`;
}
