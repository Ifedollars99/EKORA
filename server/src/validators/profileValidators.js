import { AppError } from '../utils/AppError.js';
import {
  CITY_OPTIONS,
  EDUCATION_VALUES,
  GENDER_VALUES,
  INTENTION_VALUES,
  INTERESTS,
  LIFESTYLE,
  MARITAL_VALUES,
  PREFERENCE_GENDER_VALUES,
  RELIGION_VALUES,
  STATE_NAMES,
} from '../utils/constants.js';

export function calculateAge(dateOfBirth, now = new Date()) {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const month = now.getUTCMonth() - dob.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}

export function parseArray(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.flatMap((item) => parseArray(item));
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.flatMap((item) => parseArray(item)) : [];
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function textField(value, field, { required = false, min = 1, max = 200 } = {}) {
  const cleaned = cleanText(value);
  if (!cleaned) {
    if (required) throw new AppError(`${field} is required.`, 422, 'VALIDATION_ERROR', { [field]: `${field} is required.` });
    return undefined;
  }
  if (cleaned.length < min || cleaned.length > max) {
    throw new AppError(
      `${field} must be between ${min} and ${max} characters.`,
      422,
      'VALIDATION_ERROR',
      { [field]: `${field} must be between ${min} and ${max} characters.` }
    );
  }
  return cleaned;
}

function enumField(value, field, values, { required = false, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new AppError(`${field} is required.`, 422, 'VALIDATION_ERROR', { [field]: `${field} is required.` });
    }
    return fallback;
  }
  const normalized = String(value).trim().toLowerCase();
  if (!values.includes(normalized)) {
    throw new AppError(`Choose a valid ${field.toLowerCase()}.`, 422, 'VALIDATION_ERROR', {
      [field]: 'Invalid selection.',
    });
  }
  return normalized;
}

function numberField(value, field, { min, max, required = false, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new AppError(`${field} is required.`, 422, 'VALIDATION_ERROR', { [field]: `${field} is required.` });
    }
    return fallback;
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new AppError(`${field} must be between ${min} and ${max}.`, 422, 'VALIDATION_ERROR', {
      [field]: `Must be between ${min} and ${max}.`,
    });
  }
  return Math.round(number);
}

export function parseDateOfBirth(value, { required = true } = {}) {
  if (!value) {
    if (required) throw new AppError('Date of birth is required.', 422, 'VALIDATION_ERROR', { dob: 'Date of birth is required.' });
    return undefined;
  }
  const dob = new Date(value);
  if (Number.isNaN(dob.getTime())) {
    throw new AppError('Enter a valid date of birth.', 422, 'VALIDATION_ERROR', { dob: 'Enter a valid date.' });
  }
  const age = calculateAge(dob);
  if (age < 18) {
    throw new AppError('You must be at least 18 years old to join EKORA.', 422, 'UNDERAGE', {
      dob: 'EKORA is strictly for adults aged 18 and above.',
    });
  }
  if (age > 100) {
    throw new AppError('Enter a valid date of birth.', 422, 'VALIDATION_ERROR', { dob: 'Enter a valid date.' });
  }
  dob.setUTCHours(0, 0, 0, 0);
  return dob;
}

function parseLifestyle(value) {
  let source = value;
  if (typeof value === 'string' && value.trim()) {
    try {
      source = JSON.parse(value);
    } catch {
      source = {};
    }
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined;
  const result = {};
  for (const [key, options] of Object.entries(LIFESTYLE)) {
    if (source[key] === undefined || source[key] === '') continue;
    const choice = String(source[key]).trim().toLowerCase();
    if (!options.includes(choice)) {
      throw new AppError(`Choose a valid ${key} option.`, 422, 'VALIDATION_ERROR', { lifestyle: `Invalid ${key}.` });
    }
    result[key] = choice;
  }
  return result;
}

export function parsePreferences(source = {}, { partial = false } = {}) {
  const preferences = {};
  const ageMin = numberField(source.ageMin ?? source.preferredAgeMin, 'preferredAgeMin', {
    min: 18,
    max: 99,
    required: false,
    fallback: undefined,
  });
  const ageMax = numberField(source.ageMax ?? source.preferredAgeMax, 'preferredAgeMax', {
    min: 18,
    max: 100,
    required: false,
    fallback: undefined,
  });

  if (ageMin !== undefined) preferences.ageMin = ageMin;
  if (ageMax !== undefined) preferences.ageMax = ageMax;
  if (ageMin !== undefined && ageMax !== undefined && ageMin > ageMax) {
    throw new AppError('Preferred age range is invalid.', 422, 'VALIDATION_ERROR', {
      preferredAgeMax: 'Maximum age must be greater than the minimum age.',
    });
  }

  const preferredGender = enumField(
    source.preferredGender ?? source.genderPreference,
    'preferredGender',
    PREFERENCE_GENDER_VALUES
  );
  if (preferredGender) preferences.gender = preferredGender;

  const rawStates = parseArray(source.preferredStates ?? source.states);
  if (rawStates.length) {
    const invalid = rawStates.find((state) => !STATE_NAMES.includes(state));
    if (invalid) {
      throw new AppError(`Unknown state: ${invalid}.`, 422, 'VALIDATION_ERROR', { preferredStates: 'Choose valid Nigerian states.' });
    }
    preferences.states = [...new Set(rawStates)];
  } else if (source.preferredStates !== undefined) {
    preferences.states = [];
  }

  const rawCities = parseArray(source.preferredCities ?? source.cities);
  if (rawCities.length) {
    const cities = rawCities.map((city) => cleanText(city)).filter(Boolean);
    const invalid = cities.find((city) => !CITY_OPTIONS.includes(city));
    if (invalid) {
      throw new AppError(`Unknown city: ${invalid}.`, 422, 'VALIDATION_ERROR', { preferredCities: 'Choose valid cities.' });
    }
    preferences.cities = [...new Set(cities)];
  } else if (source.preferredCities !== undefined) {
    preferences.cities = [];
  }

  const rawReligions = parseArray(source.preferredReligions ?? source.religions);
  if (rawReligions.length) {
    const religions = rawReligions.map((item) => String(item).toLowerCase());
    if (religions.some((item) => !RELIGION_VALUES.includes(item))) {
      throw new AppError('Choose valid religion preferences.', 422, 'VALIDATION_ERROR', { preferredReligions: 'Invalid selection.' });
    }
    preferences.religions = [...new Set(religions)];
  } else if (source.preferredReligions !== undefined) {
    preferences.religions = [];
  }

  const rawEducation = parseArray(source.preferredEducation ?? source.education);
  if (rawEducation.length) {
    const education = rawEducation.map((item) => String(item).toLowerCase());
    if (education.some((item) => !EDUCATION_VALUES.includes(item))) {
      throw new AppError('Choose valid education preferences.', 422, 'VALIDATION_ERROR', { preferredEducation: 'Invalid selection.' });
    }
    preferences.education = [...new Set(education)];
  } else if (source.preferredEducation !== undefined) {
    preferences.education = [];
  }

  const rawIntentions = parseArray(source.preferredIntentions ?? source.intentions);
  if (rawIntentions.length) {
    const intentions = rawIntentions.map((item) => String(item).toLowerCase());
    if (intentions.some((item) => !INTENTION_VALUES.includes(item))) {
      throw new AppError('Choose valid relationship intentions.', 422, 'VALIDATION_ERROR', {
        preferredIntentions: 'Invalid selection.',
      });
    }
    preferences.intentions = [...new Set(intentions)];
  } else if (source.preferredIntentions !== undefined) {
    preferences.intentions = [];
  }

  if (!partial && (!preferences.ageMin || !preferences.ageMax || !preferences.gender)) {
    throw new AppError('Preferred age range and gender are required.', 422, 'VALIDATION_ERROR', {
      preferences: 'Complete your partner preferences.',
    });
  }

  return preferences;
}

export function parseProfileFields(source = {}, { partial = false } = {}) {
  const profile = {};

  const firstName = textField(source.firstName, 'First name', { required: !partial, min: 2, max: 40 });
  const lastName = textField(source.lastName, 'Last name', { required: !partial, min: 2, max: 40 });
  if (firstName) profile.firstName = firstName;
  if (lastName) profile.lastName = lastName;

  const dob = parseDateOfBirth(source.dob ?? source.dateOfBirth, { required: !partial });
  if (dob) profile.dob = dob;

  const gender = enumField(source.gender, 'gender', GENDER_VALUES, { required: !partial });
  if (gender) profile.gender = gender;

  const state = textField(source.state, 'State', { required: !partial, min: 2, max: 60 });
  if (state) {
    if (!STATE_NAMES.includes(state)) {
      throw new AppError('Choose a valid Nigerian state.', 422, 'VALIDATION_ERROR', { state: 'Choose a valid state.' });
    }
    profile.state = state;
  }

  const city = textField(source.city, 'City', { required: !partial, min: 2, max: 60 });
  if (city) profile.city = city;

  const occupation = textField(source.occupation, 'Occupation', { required: !partial, min: 2, max: 80 });
  if (occupation) profile.occupation = occupation;

  const education = enumField(source.education, 'education', EDUCATION_VALUES, { required: !partial });
  if (education) profile.education = education;

  const religion = enumField(source.religion, 'religion', RELIGION_VALUES);
  if (religion) profile.religion = religion;

  const maritalStatus = enumField(source.maritalStatus, 'marital status', MARITAL_VALUES, { required: !partial });
  if (maritalStatus) profile.maritalStatus = maritalStatus;

  const bio = textField(source.bio, 'Bio', { required: !partial, min: 30, max: 600 });
  if (bio) profile.bio = bio;

  const rawIntents =
    source.relationshipIntents !== undefined
      ? source.relationshipIntents
      : source.relationshipIntent !== undefined
        ? source.relationshipIntent
        : source.intention;

  if (rawIntents !== undefined) {
    const intents = [
      ...new Set(
        parseArray(rawIntents)
          .map((item) => String(item).trim().toLowerCase())
          .filter(Boolean)
      ),
    ];
    if (!intents.length) {
      throw new AppError('Choose at least one relationship intention.', 422, 'VALIDATION_ERROR', {
        relationshipIntents: 'Choose at least one relationship intention.',
        relationshipIntent: 'Choose what you are looking for.',
      });
    }
    if (intents.some((item) => !INTENTION_VALUES.includes(item))) {
      throw new AppError('Choose valid relationship intentions.', 422, 'VALIDATION_ERROR', {
        relationshipIntents: 'Choose valid relationship intentions.',
        relationshipIntent: 'Choose valid relationship intentions.',
      });
    }
    profile.relationshipIntents = intents;
    profile.relationshipIntent = intents[0];
  } else if (!partial) {
    throw new AppError('Choose at least one relationship intention.', 422, 'VALIDATION_ERROR', {
      relationshipIntents: 'Choose at least one relationship intention.',
      relationshipIntent: 'Choose what you are looking for.',
    });
  }

  if (source.interests !== undefined) {
    const interests = [...new Set(parseArray(source.interests).map((item) => cleanText(item)))];
    if (!interests.length || interests.length > 8) {
      throw new AppError('Choose between 1 and 8 interests.', 422, 'VALIDATION_ERROR', {
        interests: 'Choose between 1 and 8 interests.',
      });
    }
    const invalid = interests.find((item) => !INTERESTS.includes(item));
    if (invalid) {
      throw new AppError(`Unknown interest: ${invalid}.`, 422, 'VALIDATION_ERROR', { interests: 'Choose from the provided interests.' });
    }
    profile.interests = interests;
  } else if (!partial) {
    throw new AppError('Choose at least one interest.', 422, 'VALIDATION_ERROR', { interests: 'Choose at least one interest.' });
  }

  const lifestyle = parseLifestyle(source.lifestyle);
  if (lifestyle) profile.lifestyle = lifestyle;

  const heightCm = numberField(source.heightCm, 'height', { min: 120, max: 230, fallback: undefined });
  if (heightCm !== undefined) profile.heightCm = heightCm;

  const visibility = source.visibility;
  if (visibility !== undefined) {
    let parsed = visibility;
    if (typeof visibility === 'string') {
      try {
        parsed = JSON.parse(visibility);
      } catch {
        parsed = null;
      }
    }
    if (parsed && typeof parsed === 'object') {
      profile.visibility = {
        discoverable: parsed.discoverable !== false,
        showOnlineStatus: parsed.showOnlineStatus !== false,
      };
    }
  }

  return profile;
}

export function parseProfileUpdate(source = {}) {
  return parseProfileFields(source, { partial: true });
}

export function parsePagination(query, { defaultLimit = 12, maxLimit = 50 } = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}
