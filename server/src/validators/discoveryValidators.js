import { parseArray } from './profileValidators.js';
import { GENDER_VALUES, INTENTION_VALUES, RELIGION_VALUES, EDUCATION_VALUES } from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';

const toNumber = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export function parseDiscoveryFilters(query) {
  const filters = {};
  const ageMin = toNumber(query.ageMin);
  const ageMax = toNumber(query.ageMax);

  if (ageMin !== undefined) filters.ageMin = Math.max(18, Math.min(100, ageMin));
  if (ageMax !== undefined) filters.ageMax = Math.max(18, Math.min(100, ageMax));
  if (filters.ageMin && filters.ageMax && filters.ageMin > filters.ageMax) {
    throw new AppError('Age range is invalid.', 422, 'VALIDATION_ERROR', { age: 'Minimum age must be lower than maximum age.' });
  }

  if (query.state) filters.state = String(query.state).trim();
  if (query.city) filters.city = String(query.city).trim();
  if (query.gender) {
    const gender = String(query.gender).toLowerCase();
    if (!GENDER_VALUES.includes(gender)) throw new AppError('Invalid gender filter.', 422, 'VALIDATION_ERROR');
    filters.gender = gender;
  }
  if (query.religion) {
    const religion = String(query.religion).toLowerCase();
    if (!RELIGION_VALUES.includes(religion)) throw new AppError('Invalid religion filter.', 422, 'VALIDATION_ERROR');
    filters.religion = religion;
  }
  if (query.education) {
    const education = String(query.education).toLowerCase();
    if (!EDUCATION_VALUES.includes(education)) throw new AppError('Invalid education filter.', 422, 'VALIDATION_ERROR');
    filters.education = education;
  }
  if (query.intention) {
    const intention = String(query.intention).toLowerCase();
    if (!INTENTION_VALUES.includes(intention)) throw new AppError('Invalid intention filter.', 422, 'VALIDATION_ERROR');
    filters.intention = intention;
  }
  const interests = parseArray(query.interests);
  if (interests.length) filters.interests = interests;

  return filters;
}
