import {
  differenceInCalendarDays,
  format,
  formatDistanceToNow,
  isThisYear,
  isToday,
  isYesterday,
} from 'date-fns';

export function formatPhoneDisplay(phone) {
  const national = String(phone || '').replace('+234', '');
  if (national.length !== 10) return phone || '';
  return `+234 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

export function phoneToDigits(input) {
  let digits = String(input || '').replace(/\D/g, '');
  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

export function isValidPhoneDigits(digits) {
  return /^[789][01]\d{8}$/.test(digits);
}

export function toE164(digits) {
  return `+234${phoneToDigits(digits)}`;
}

export function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function formatDate(value, pattern = 'd MMM yyyy') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return format(date, pattern);
}

export function formatDateTime(value) {
  if (!value) return '—';
  return `${formatDate(value, 'd MMM yyyy')} · ${formatDate(value, 'h:mm a')}`;
}

export function formatTime(value) {
  if (!value) return '';
  return formatDate(value, 'h:mm a');
}

export function formatRelative(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  if (isToday(date)) return format(date, 'h:mm a');
  if (isYesterday(date)) return 'Yesterday';
  if (differenceInCalendarDays(new Date(), date) < 7) return format(date, 'EEE');
  if (isThisYear(date)) return format(date, 'd MMM');
  return format(date, 'd MMM yyyy');
}

export function formatFromNow(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return formatDistanceToNow(date, { addSuffix: true });
}

export function memberSince(value) {
  if (!value) return '';
  return formatDate(value, 'MMMM yyyy');
}

export function calculateAge(dob) {
  if (!dob) return null;
  const date = new Date(dob);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

export function dateInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function maxAdultBirthDate() {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 18);
  return date.toISOString().slice(0, 10);
}

export function minBirthDate() {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 100);
  return date.toISOString().slice(0, 10);
}

export function truncate(value, length = 90) {
  const text = String(value || '');
  return text.length > length ? `${text.slice(0, length).trim()}…` : text;
}

export function firstNameOf(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'there';
}

export function naira(value) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
}
