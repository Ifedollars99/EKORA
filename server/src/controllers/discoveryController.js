import crypto from 'node:crypto';
import Block from '../models/Block.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { calculateCompatibility } from '../services/compatibilityService.js';
import { asyncHandler } from '../utils/AppError.js';
import { serializePublicProfile } from '../utils/serializers.js';
import { parseDiscoveryFilters } from '../validators/discoveryValidators.js';
import { parsePagination } from '../validators/profileValidators.js';

const daySeed = () => new Date().toISOString().slice(0, 10);

const hashJitter = (viewerId, candidateId) => {
  const hash = crypto.createHash('sha1').update(`${viewerId}:${candidateId}:${daySeed()}`).digest('hex');
  return parseInt(hash.slice(0, 4), 16) / 65535;
};

const ageFromDob = (dob, now = new Date()) => {
  const date = new Date(dob);
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
};

async function excludedUserIds(viewerId) {
  const [likes, blocks] = await Promise.all([
    Like.find({ from: viewerId }).select('to').lean(),
    Block.find({ $or: [{ blocker: viewerId }, { blocked: viewerId }] }).select('blocker blocked').lean(),
  ]);
  const excluded = new Set(likes.map((like) => String(like.to)));
  blocks.forEach((block) => {
    excluded.add(String(block.blocker));
    excluded.add(String(block.blocked));
  });
  return [...excluded];
}

export const getDiscoveryFeed = asyncHandler(async (req, res) => {
  if (!req.user.profile) {
    return res.json({
      success: true,
      data: {
        profiles: [],
        meta: { total: 0, page: 1, hasMore: false, needsOnboarding: true },
      },
    });
  }

  const viewerProfile = await Profile.findById(req.user.profile);
  const filters = parseDiscoveryFilters(req.query);
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12, maxLimit: 30 });
  const excluded = await excludedUserIds(req.user._id);

  const userQuery = {
    _id: { $nin: [...excluded, req.user._id] },
    status: 'active',
    onboardingComplete: true,
    role: { $ne: 'admin' },
    deletedAt: null,
  };
  const candidateUsers = await User.find(userQuery)
    .select('_id lastActiveAt membership createdAt emailVerifiedAt')
    .limit(600)
    .lean();
  const candidateIds = candidateUsers.map((user) => user._id);

  if (!candidateIds.length) {
    return res.json({
      success: true,
      data: {
        profiles: [],
        meta: {
          total: 0,
          page,
          hasMore: false,
          compatibilityDisclaimer: 'Compatibility is a guide based on your preferences, not a guarantee about any relationship.',
        },
      },
    });
  }

  const profileQuery = {
    user: { $in: candidateIds },
    moderationStatus: 'active',
    'visibility.discoverable': true,
  };

  if (filters.state) profileQuery.state = filters.state;
  if (filters.city) profileQuery.city = filters.city;
  if (filters.religion) profileQuery.religion = filters.religion;
  if (filters.education) profileQuery.education = filters.education;
  if (filters.intention) {
    profileQuery.$or = [
      { relationshipIntents: filters.intention },
      { relationshipIntent: filters.intention },
    ];
  }
  if (filters.interests?.length) profileQuery.interests = { $in: filters.interests };

  const effectiveGender =
    filters.gender ||
    (viewerProfile.preferences?.gender === 'men'
      ? 'man'
      : viewerProfile.preferences?.gender === 'women'
        ? 'woman'
        : undefined);
  if (effectiveGender) profileQuery.gender = effectiveGender;

  const ageMin = filters.ageMin ?? viewerProfile.preferences?.ageMin;
  const ageMax = filters.ageMax ?? viewerProfile.preferences?.ageMax;
  if (ageMin || ageMax) {
    if (ageMin) {
      const latestDob = new Date();
      latestDob.setUTCFullYear(latestDob.getUTCFullYear() - ageMin);
      profileQuery.dob = { ...profileQuery.dob, $lte: latestDob };
    }
    if (ageMax) {
      const earliestDob = new Date();
      earliestDob.setUTCFullYear(earliestDob.getUTCFullYear() - ageMax - 1);
      earliestDob.setUTCDate(earliestDob.getUTCDate() + 1);
      profileQuery.dob = { ...profileQuery.dob, $gte: earliestDob };
    }
  }

  const candidates = await Profile.find(profileQuery).limit(500);
  const userMap = new Map(candidateUsers.map((user) => [String(user._id), user]));

  const ranked = [];
  for (const profile of candidates) {
    const user = userMap.get(String(profile.user));
    if (!user) continue;
    if (!profile.photos?.some((photo) => photo.status === 'approved')) continue;
    const age = ageFromDob(profile.dob);
    if (age < 18) continue;
    if (filters.ageMin && age < filters.ageMin) continue;
    if (filters.ageMax && age > filters.ageMax) continue;

    const compatibility = calculateCompatibility(req.user, viewerProfile, user, profile);
    const jitter = hashJitter(req.user._id, user._id) * 3;
    const boostBonus = profile.boostedUntil && new Date(profile.boostedUntil) > new Date() ? 10 : 0;
    const membershipBonus = user.membership?.plan === 'premium' ? 2 : user.membership?.plan === 'gold' ? 1 : 0;
    ranked.push({
      profile,
      user,
      compatibility,
      _rank: compatibility.score + jitter + boostBonus + membershipBonus,
    });
  }

  ranked.sort((a, b) => b._rank - a._rank);
  const total = ranked.length;
  const pageItems = ranked.slice(skip, skip + limit);

  res.json({
    success: true,
    data: {
      profiles: pageItems.map(({ profile, user, compatibility }) =>
        serializePublicProfile(profile, user, {
          viewerId: req.user._id,
          compatibility,
        })
      ),
      meta: {
        total,
        page,
        limit,
        hasMore: skip + pageItems.length < total,
        nextPage: skip + pageItems.length < total ? page + 1 : null,
        compatibilityDisclaimer: 'Compatibility is a guide based on your preferences, not a guarantee about any relationship.',
        appliedFilters: filters,
        defaults: {
          ageMin: viewerProfile.preferences?.ageMin,
          ageMax: viewerProfile.preferences?.ageMax,
        },
      },
    },
  });
});

export const discoverSummary = asyncHandler(async (req, res) => {
  if (!req.user.profile) {
    return res.json({ success: true, data: { available: 0 } });
  }
  const excluded = await excludedUserIds(req.user._id);
  const eligibleUsers = await User.find({
    _id: { $nin: [...excluded, req.user._id] },
    status: 'active',
    onboardingComplete: true,
    role: { $ne: 'admin' },
    deletedAt: null,
  })
    .select('_id')
    .lean();
  const available = await Profile.countDocuments({
    user: { $in: eligibleUsers.map((user) => user._id) },
    moderationStatus: 'active',
    'visibility.discoverable': true,
    'photos.status': 'approved',
  });
  res.json({ success: true, data: { available } });
});
