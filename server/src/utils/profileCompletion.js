const WEIGHTED_FIELDS = [
  'firstName',
  'lastName',
  'dob',
  'gender',
  'state',
  'city',
  'occupation',
  'education',
  'maritalStatus',
  'bio',
  'relationshipIntent',
];

export function calculateProfileCompletion(profile) {
  if (!profile) return 0;
  let earned = 0;
  const total = WEIGHTED_FIELDS.length + 5;
  const approvedPhotos = (profile.photos || []).filter((photo) => photo.status === 'approved').length;

  WEIGHTED_FIELDS.forEach((field) => {
    if (field === 'relationshipIntent') {
      if (profile.relationshipIntents?.length || profile.relationshipIntent) earned += 1;
    } else if (profile[field]) {
      earned += 1;
    }
  });
  if (profile.interests?.length >= 3) earned += 1;
  else if (profile.interests?.length >= 1) earned += 0.5;
  if (approvedPhotos >= 1) earned += 1;
  if (approvedPhotos >= 3) earned += 1;
  if (profile.preferences?.ageMin && profile.preferences?.ageMax && profile.preferences?.gender) earned += 1;
  if (profile.bio && profile.bio.length >= 120) earned += 1;

  return Math.max(10, Math.min(100, Math.round((earned / total) * 100)));
}

export function recomputeCompletion(profile) {
  profile.completion = calculateProfileCompletion(profile);
  return profile.completion;
}
