import { isUserOnline } from '../sockets/presence.js';
import { MEMBERSHIP_PLANS } from './constants.js';
import { profileIntentions } from './intentions.js';

const tierFor = (user) => {
  const plan = user?.membership?.plan || 'free';
  if (plan === 'free') return null;
  if (user.membership.expiresAt && new Date(user.membership.expiresAt) < new Date()) return null;
  return plan;
};

function approvedPhotos(profile, owner) {
  if (!profile?.photos) return [];
  return profile.photos
    .filter((photo) => owner || photo.status === 'approved')
    .map((photo) => ({
      id: String(photo._id),
      url: photo.url,
      isPrimary: Boolean(photo.isPrimary),
      ...(owner ? { status: photo.status, uploadedAt: photo.uploadedAt } : {}),
    }));
}

function pickPrimary(profile, photos, owner) {
  return (
    photos.find((photo) => photo.isPrimary)?.url ||
    photos[0]?.url ||
    (owner ? null : null) ||
    null
  );
}

export function serializePublicProfile(profile, user, options = {}) {
  if (!profile) return null;
  const { owner = false, compatibility = null, viewerId = null } = options;
  const photos = approvedPhotos(profile, owner);
  const showPresence = profile.visibility?.showOnlineStatus !== false;
  const online = showPresence ? isUserOnline(user?._id || profile.user) : false;
  const intentions = profileIntentions(profile);

  return {
    id: String(profile._id),
    userId: String(user?._id || profile.user),
    firstName: profile.firstName,
    lastInitial: profile.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
    fullName: owner ? `${profile.firstName} ${profile.lastName}` : undefined,
    lastName: owner ? profile.lastName : undefined,
    age: profile.age,
    gender: profile.gender,
    state: profile.state,
    city: profile.city,
    occupation: profile.occupation,
    education: profile.education,
    religion: profile.religion,
    maritalStatus: profile.maritalStatus,
    bio: profile.bio,
    interests: profile.interests || [],
    relationshipIntents: intentions,
    relationshipIntent: intentions[0] || null,
    heightCm: profile.heightCm || null,
    lifestyle: profile.lifestyle || {},
    preferences: owner ? profile.preferences : undefined,
    verification: {
      status: profile.verification?.status || 'unverified',
      reviewedAt: owner || profile.verification?.status === 'verified' ? profile.verification?.reviewedAt || null : null,
    },
    photos,
    photo: pickPrimary(profile, photos, owner),
    profileViews: owner ? profile.profileViews || 0 : undefined,
    completion: profile.completion,
    memberSince: profile.createdAt,
    lastActiveAt: showPresence ? user?.lastActiveAt || profile.lastActiveAt : null,
    isOnline: online,
    membershipTier: tierFor(user),
    boosted: Boolean(profile.boostedUntil && new Date(profile.boostedUntil) > new Date()),
    visibility: owner ? profile.visibility : undefined,
    boostedUntil: owner ? profile.boostedUntil : undefined,
    moderationStatus: owner ? profile.moderationStatus : undefined,
    compatibility,
    isSelf: viewerId ? String(viewerId) === String(user?._id || profile.user) : false,
  };
}

export function serializeSelf(user, profile) {
  const plan = user.membership?.plan || 'free';
  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
    status: user.status,
    onboardingComplete: user.onboardingComplete,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    membership: {
      plan,
      since: user.membership?.since || null,
      expiresAt: user.membership?.expiresAt || null,
      messagesPerDay: MEMBERSHIP_PLANS[plan]?.messagesPerDay ?? null,
      boostsRemaining: user.membership?.boostsRemaining || 0,
    },
    profile: profile ? serializePublicProfile(profile, user, { owner: true, viewerId: user._id }) : null,
  };
}

export function serializeNotification(notification) {
  const item = notification?.toObject ? notification.toObject() : notification;
  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    body: item.body,
    link: item.link,
    read: Boolean(item.readAt),
    readAt: item.readAt,
    createdAt: item.createdAt,
    actor: item.actor
      ? {
          id: String(item.actor._id || item.actor),
          firstName: item.actor.profile?.firstName || item.actor.firstName || null,
        }
      : null,
  };
}

export { tierFor };
