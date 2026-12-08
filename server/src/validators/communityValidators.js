import {
  COMMUNITY_CATEGORY_VALUES,
  COMMUNITY_ROLE_VALUES,
  COMMUNITY_STREAK_ACTIVITY_VALUES,
  STATE_NAMES,
} from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';

function cleanText(value, { label, min = 0, max = 2000, required = false } = {}) {
  const text = String(value ?? '').replace(/\u0000/g, '').trim();
  if (required && !text) throw new AppError(`${label} is required.`, 422, 'VALIDATION_ERROR');
  if (text.length < min) {
    throw new AppError(`${label} must be at least ${min} characters.`, 422, 'VALIDATION_ERROR');
  }
  if (text.length > max) {
    throw new AppError(`${label} must be under ${max} characters.`, 422, 'VALIDATION_ERROR');
  }
  return text;
}

function parseTags(value) {
  if (value === undefined || value === null || value === '') return [];
  const items = Array.isArray(value)
    ? value
    : String(value)
        .split(',')
        .map((item) => item.trim());
  const unique = [...new Set(items.map((item) => String(item).trim()).filter(Boolean))];
  if (unique.length > 8) throw new AppError('Choose up to 8 tags.', 422, 'VALIDATION_ERROR');
  if (unique.some((item) => item.length > 28)) {
    throw new AppError('Keep each tag under 28 characters.', 422, 'VALIDATION_ERROR');
  }
  return unique;
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase());
}

export function validateCommunityInput(body, { partial = false } = {}) {
  const output = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body || {}, key);

  if (has('name') || !partial) {
    const name = cleanText(body?.name, { label: 'Community name', min: 3, max: 60, required: true });
    if (!/[a-zA-Z0-9]/.test(name)) {
      throw new AppError('Use at least one letter or number in the community name.', 422, 'VALIDATION_ERROR');
    }
    output.name = name;
  }

  if (has('description') || !partial) {
    output.description = cleanText(body?.description, {
      label: 'Description',
      min: 30,
      max: 1200,
      required: true,
    });
  }

  if (has('category') || !partial) {
    const category = String(body?.category || '').trim();
    if (!COMMUNITY_CATEGORY_VALUES.includes(category)) {
      throw new AppError('Choose a valid community category.', 422, 'VALIDATION_ERROR');
    }
    output.category = category;
  }

  if (has('visibility') || !partial) {
    const visibility = String(body?.visibility || 'public').trim();
    if (!['public', 'private'].includes(visibility)) {
      throw new AppError('Choose whether the community is public or private.', 422, 'VALIDATION_ERROR');
    }
    output.visibility = visibility;
  }

  if (has('tags')) output.tags = parseTags(body.tags);
  if (has('rules')) {
    output.rules = cleanText(body.rules, { label: 'Community rules', max: 2000 });
  }
  if (has('state')) {
    const state = cleanText(body.state, { label: 'State', max: 60 });
    if (state && !STATE_NAMES.includes(state)) {
      throw new AppError('Choose a valid Nigerian state.', 422, 'VALIDATION_ERROR');
    }
    output.state = state;
  }
  if (has('city')) output.city = cleanText(body.city, { label: 'City', max: 60 });
  if (has('settings') && body.settings && typeof body.settings === 'object') {
    const settings = {};
    if (Object.prototype.hasOwnProperty.call(body.settings, 'allowMemberInvites')) {
      settings.allowMemberInvites = parseBoolean(body.settings.allowMemberInvites, true);
    }
    if (Object.prototype.hasOwnProperty.call(body.settings, 'chatEnabled')) {
      settings.chatEnabled = parseBoolean(body.settings.chatEnabled, true);
    }
    if (Object.keys(settings).length) output.settings = settings;
  }

  if (partial && !Object.keys(output).length) {
    throw new AppError('Nothing was provided to update.', 422, 'VALIDATION_ERROR');
  }
  return output;
}

export function normalizeCommunityRole(value) {
  const role = String(value || '').trim();
  if (!COMMUNITY_ROLE_VALUES.includes(role) || role === 'owner') {
    throw new AppError('Choose a valid member role.', 422, 'VALIDATION_ERROR');
  }
  return role;
}

export function validateInvitationMessage(value) {
  return cleanText(value, { label: 'Invitation note', max: 500 });
}

export function validateJoinMessage(value) {
  return cleanText(value, { label: 'Request note', max: 500 });
}

export function validateCommunityMessage(value) {
  const text = cleanText(value, { label: 'Message', max: 2000, required: true });
  return text;
}

export function validateMuteHours(value) {
  if (value === undefined || value === null || value === '' || value === 0 || value === '0') return 0;
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours < 0 || hours > 720) {
    throw new AppError('Mute duration must be between 0 and 720 hours.', 422, 'VALIDATION_ERROR');
  }
  return Math.round(hours);
}

export function validateCommunityStreakSettings(body) {
  const output = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body || {}, key);

  if (has('enabled')) output.enabled = parseBoolean(body.enabled, true);

  if (has('activityKinds')) {
    const list = Array.isArray(body.activityKinds)
      ? body.activityKinds
      : String(body.activityKinds || '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
    const unique = [...new Set(list.map(String))];
    if (unique.some((item) => !COMMUNITY_STREAK_ACTIVITY_VALUES.includes(item))) {
      throw new AppError('Choose valid streak activities.', 422, 'VALIDATION_ERROR');
    }
    output.activityKinds = unique;
  }

  if (has('thresholdType')) {
    const thresholdType = String(body.thresholdType || '').trim();
    if (!['count', 'percent'].includes(thresholdType)) {
      throw new AppError('Choose a member count or a percentage threshold.', 422, 'VALIDATION_ERROR');
    }
    output.thresholdType = thresholdType;
  }

  if (has('thresholdValue')) {
    const value = Number(body.thresholdValue);
    if (!Number.isFinite(value) || value < 1 || value > 10000) {
      throw new AppError('Choose a threshold between 1 and 10,000.', 422, 'VALIDATION_ERROR');
    }
    output.thresholdValue = Math.round(value);
  }

  if (has('notifyDaily')) output.notifyDaily = parseBoolean(body.notifyDaily, true);

  const thresholdType = output.thresholdType;
  const thresholdValue = output.thresholdValue;
  if (thresholdType === 'percent' && thresholdValue > 100) {
    throw new AppError('A percentage threshold cannot be above 100.', 422, 'VALIDATION_ERROR');
  }

  if (!Object.keys(output).length) {
    throw new AppError('Nothing was provided to update.', 422, 'VALIDATION_ERROR');
  }
  return output;
}

export function validateCommunityAppreciationNote(value) {
  return cleanText(value, { label: 'Appreciation note', max: 280 });
}
