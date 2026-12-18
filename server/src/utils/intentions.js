/**
 * Returns every relationship intention on a profile, including profiles that
 * only have the legacy singular field. Order is preserved and duplicates are
 * removed so display, matching, and filtering all see the same list.
 */
export function profileIntentions(profile) {
  if (!profile) return [];
  const stored = Array.isArray(profile.relationshipIntents) ? profile.relationshipIntents : [];
  const legacy = profile.relationshipIntent ? [profile.relationshipIntent] : [];
  return [...new Set([...stored, ...legacy].filter(Boolean))];
}
