import { ACCOUNT_STATUSES, MEMBERSHIP_PLANS, REPORT_REASONS, REPORT_STATUSES } from '../../constants';

export function accountStatusMeta(value) {
  return ACCOUNT_STATUSES.find((item) => item.value === value) || { value, label: value || 'Unknown', tone: 'neutral' };
}

export function reportStatusMeta(value) {
  return REPORT_STATUSES.find((item) => item.value === value) || { value, label: value || 'Unknown', tone: 'neutral' };
}

export function reportReasonLabel(value) {
  return REPORT_REASONS.find((item) => item.value === value)?.label || value || 'Other';
}

export function planName(value) {
  return MEMBERSHIP_PLANS[value]?.name || 'EKORA Free';
}

export const ACCOUNT_STATUS_OPTIONS = ACCOUNT_STATUSES.filter((item) => item.value !== 'deleted');

export const PLAN_OPTIONS = ['free', 'gold', 'premium'].map((value) => ({
  value,
  label: MEMBERSHIP_PLANS[value].name,
}));

export const VERIFICATION_OPTIONS = [
  { value: 'unverified', label: 'Unverified' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
];
