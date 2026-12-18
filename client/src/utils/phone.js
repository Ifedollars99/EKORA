import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import examples from 'libphonenumber-js/examples.mobile';

export const DEFAULT_COUNTRY = 'NG';

// Markets where EKORA is most likely to see members first. The picker
// still includes every country libphonenumber knows about.
export const POPULAR_COUNTRIES = [
  'NG',
  'GH',
  'KE',
  'ZA',
  'US',
  'GB',
  'CA',
  'DE',
  'FR',
  'IN',
  'BR',
  'AE',
];

let regionNames = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionNames = null;
}

function countryName(iso2) {
  try {
    return regionNames?.of(iso2) || iso2;
  } catch {
    return iso2;
  }
}

export const countries = getCountries()
  .map((iso2) => ({
    iso2,
    name: countryName(iso2),
    dialCode: getCountryCallingCode(iso2),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

export const countryMap = new Map(countries.map((country) => [country.iso2, country]));

export function getCountry(iso2) {
  return countryMap.get(iso2) || countryMap.get(DEFAULT_COUNTRY);
}

export function getCountryName(iso2) {
  return getCountry(iso2)?.name || iso2;
}

export function getPhoneExample(iso2) {
  const example = getExampleNumber(iso2, examples);
  return example ? example.formatNational() : '';
}

export function formatPhoneInput(value, iso2) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits && !raw.startsWith('+')) return '';

  // Feed the formatter one character at a time. A single .input() call can
  // misinterpret leading digits when no trunk prefix is present.
  const formatter = new AsYouType(iso2);
  let formatted = raw.startsWith('+') ? formatter.input('+') : '';
  for (const digit of digits) formatted = formatter.input(digit);
  return formatted;
}

export function parsePhoneNumber(value, iso2) {
  const input = String(value || '').trim();
  if (!input) return null;
  try {
    return parsePhoneNumberFromString(input, iso2);
  } catch {
    return null;
  }
}

export function isValidPhoneNumber(value, iso2) {
  return Boolean(parsePhoneNumber(value, iso2)?.isValid());
}

export function toE164(value, iso2) {
  const parsed = parsePhoneNumber(value, iso2);
  return parsed?.isValid() ? parsed.number : null;
}

/**
 * Splits an E.164 (or otherwise parseable international) number into the
 * country selector value and a national-format string for the phone input.
 */
export function splitPhoneNumber(phone) {
  const parsed = parsePhoneNumberFromString(String(phone || '').trim());
  if (!parsed || !parsed.country) return null;
  return {
    country: parsed.country,
    national: parsed.formatNational(),
  };
}

export function formatPhoneDisplay(phone) {
  const parsed = parsePhoneNumberFromString(String(phone || '').trim());
  if (parsed?.isValid()) return parsed.formatInternational();
  return phone || '';
}
