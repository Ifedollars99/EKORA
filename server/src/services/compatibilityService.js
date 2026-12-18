import { profileIntentions } from '../utils/intentions.js';

const SERIOUS_INTENTIONS = new Set(['marriage', 'long-term', 'serious-dating']);

const ageWithin = (age, prefs) => {
  if (!prefs) return true;
  const min = prefs.ageMin ?? 18;
  const max = prefs.ageMax ?? 100;
  return age >= min && age <= max;
};

const genderWanted = (preference, gender) => {
  if (!preference || preference === 'everyone') return true;
  return (preference === 'men' && gender === 'man') || (preference === 'women' && gender === 'woman');
};

const overlap = (first = [], second = []) => {
  const set = new Set(second);
  return first.filter((item) => set.has(item));
};

const includesOrEmpty = (list, value) => !list?.length || list.includes(value);

/**
 * A transparent, explainable compatibility score. It is a discovery aid,
 * never a promise about relationship outcomes.
 */
export function calculateCompatibility(viewer, viewerProfile, candidate, candidateProfile) {
  const viewerPrefs = viewerProfile.preferences || {};
  const candidatePrefs = candidateProfile.preferences || {};
  const viewerAge = viewerProfile.age;
  const candidateAge = candidateProfile.age;

  const ageMutual = ageWithin(candidateAge, viewerPrefs) && ageWithin(viewerAge, candidatePrefs);
  const ageOneWay = ageWithin(candidateAge, viewerPrefs) || ageWithin(viewerAge, candidatePrefs);
  const ageGap = Math.abs(viewerAge - candidateAge);
  const ageScore = ageMutual ? 20 : ageOneWay ? 13 : ageGap <= 8 ? 7 : ageGap <= 15 ? 3 : 0;

  const sameCity = viewerProfile.state === candidateProfile.state && viewerProfile.city === candidateProfile.city;
  const sameState = viewerProfile.state === candidateProfile.state;
  const locationPreferred =
    (viewerPrefs.states?.length ? viewerPrefs.states.includes(candidateProfile.state) : true) &&
    (viewerPrefs.cities?.length ? viewerPrefs.cities.includes(candidateProfile.city) : true);
  const locationScore = sameCity ? 15 : sameState ? 12 : locationPreferred ? 8 : 3;

  const sharedInterests = overlap(viewerProfile.interests, candidateProfile.interests);
  const smallerInterestSet = Math.min(viewerProfile.interests?.length || 1, candidateProfile.interests?.length || 1);
  const interestRatio = sharedInterests.length / Math.max(1, smallerInterestSet);
  const interestsScore = sharedInterests.length
    ? Math.min(20, Math.round(sharedInterests.length * 4 + interestRatio * 4))
    : 0;

  const viewerIntents = profileIntentions(viewerProfile);
  const candidateIntents = profileIntentions(candidateProfile);
  const sharedIntents = overlap(viewerIntents, candidateIntents);
  const bothSerious =
    viewerIntents.some((intent) => SERIOUS_INTENTIONS.has(intent)) &&
    candidateIntents.some((intent) => SERIOUS_INTENTIONS.has(intent));
  const intentPreferred =
    !viewerPrefs.intentions?.length || candidateIntents.some((intent) => viewerPrefs.intentions.includes(intent));
  const intentionsScore = sharedIntents.length ? 15 : bothSerious ? 11 : intentPreferred ? 7 : 2;

  const viewerWantsCandidate = genderWanted(viewerPrefs.gender, candidateProfile.gender);
  const candidateWantsViewer = genderWanted(candidatePrefs.gender, viewerProfile.gender);
  const viewerAgePrefMet = ageWithin(candidateAge, viewerPrefs);
  const candidateAgePrefMet = ageWithin(viewerAge, candidatePrefs);
  const religionPrefMet =
    includesOrEmpty(viewerPrefs.religions, candidateProfile.religion) &&
    includesOrEmpty(candidatePrefs.religions, viewerProfile.religion);
  const educationPrefMet = includesOrEmpty(viewerPrefs.education, candidateProfile.education);
  const mutualScore =
    (viewerWantsCandidate ? 4 : 0) +
    (candidateWantsViewer ? 4 : 0) +
    (viewerAgePrefMet ? 3 : 0) +
    (candidateAgePrefMet ? 3 : 0) +
    (religionPrefMet ? 3 : 0) +
    (educationPrefMet ? 3 : 0);

  const sameReligion =
    viewerProfile.religion && candidateProfile.religion && viewerProfile.religion === candidateProfile.religion
      ? 3
      : 0;
  const sameEducation = viewerProfile.education === candidateProfile.education ? 2 : 0;
  const lifestyleKeys = ['smoking', 'drinking', 'exercise', 'children', 'diet'];
  const comparableLifestyle = lifestyleKeys.filter(
    (key) =>
      viewerProfile.lifestyle?.[key] &&
      candidateProfile.lifestyle?.[key] &&
      viewerProfile.lifestyle[key] !== 'prefer-not-say' &&
      candidateProfile.lifestyle[key] !== 'prefer-not-say'
  );
  const lifestyleMatches = comparableLifestyle.filter(
    (key) => viewerProfile.lifestyle[key] === candidateProfile.lifestyle[key]
  ).length;
  const lifestyleScore = comparableLifestyle.length
    ? Math.min(3, Math.round((lifestyleMatches / comparableLifestyle.length) * 3))
    : 1;
  const trustScore = candidateProfile.verification?.status === 'verified' ? 2 : 1;
  const valuesScore = Math.min(10, sameReligion + sameEducation + lifestyleScore + trustScore);

  const breakdown = [
    { key: 'age', label: 'Age alignment', earned: ageScore, max: 20 },
    { key: 'location', label: 'Location', earned: locationScore, max: 15 },
    { key: 'interests', label: 'Shared interests', earned: interestsScore, max: 20 },
    { key: 'intentions', label: 'Relationship goals', earned: intentionsScore, max: 15 },
    { key: 'preferences', label: 'Mutual preferences', earned: mutualScore, max: 20 },
    { key: 'values', label: 'Lifestyle & trust', earned: valuesScore, max: 10 },
  ];

  const score = Math.max(0, Math.min(100, breakdown.reduce((total, item) => total + item.earned, 0)));
  const label = score >= 85 ? 'Exceptional match' : score >= 70 ? 'Strong match' : score >= 55 ? 'Promising' : 'Worth exploring';

  return {
    score,
    label,
    breakdown,
    sharedInterests,
    reason:
      sharedInterests.length > 0
        ? `You both enjoy ${sharedInterests.slice(0, 2).join(' and ')}.`
        : sameState
          ? `You both live in ${candidateProfile.state}.`
          : 'A new connection worth discovering.',
    disclaimer: 'Compatibility is a guide based on your preferences, not a guarantee about any relationship.',
  };
}

export function candidateMatchesViewerPreferences(viewerProfile, candidateProfile) {
  const prefs = viewerProfile.preferences || {};
  return (
    genderWanted(prefs.gender, candidateProfile.gender) &&
    ageWithin(candidateProfile.age, prefs) &&
    includesOrEmpty(prefs.states, candidateProfile.state) &&
    includesOrEmpty(prefs.cities, candidateProfile.city) &&
    includesOrEmpty(prefs.religions, candidateProfile.religion) &&
    includesOrEmpty(prefs.education, candidateProfile.education) &&
    (!prefs.intentions?.length ||
      profileIntentions(candidateProfile).some((intent) => prefs.intentions.includes(intent)))
  );
}
