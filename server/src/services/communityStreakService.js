import Community from '../models/Community.js';
import CommunityMember from '../models/CommunityMember.js';
import CommunityStreak from '../models/CommunityStreak.js';
import CommunityStreakActivity from '../models/CommunityStreakActivity.js';
import Profile from '../models/Profile.js';
import { createNotification } from './notificationService.js';
import { emitToCommunity } from '../sockets/emitter.js';
import { AppError } from '../utils/AppError.js';
import {
  COMMUNITY_STREAK_ACTIVITY_TYPES,
  COMMUNITY_STREAK_ACTIVITY_VALUES,
  COMMUNITY_STREAK_MILESTONES,
} from '../utils/constants.js';
import { lagosDayIndex, lagosDayKey, lagosHour, shiftDayKey } from './streakService.js';

export const COMMUNITY_STREAK_REMINDER_HOUR = 9;
const MAINTENANCE_INTERVAL_MS = 10 * 60 * 1000;

export const COMMUNITY_STREAK_DEFAULT_ACTIVITY_KINDS = Object.freeze([
  'check_in',
  'discussion',
  'photo_challenge',
]);

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  activityKinds: [...COMMUNITY_STREAK_DEFAULT_ACTIVITY_KINDS],
  thresholdType: 'percent',
  thresholdValue: 50,
  notifyDaily: true,
});

const CHALLENGE_PROMPTS = [
  { title: 'A small moment of joy from today', hint: 'Food, light, a face, a place — anything that made today softer.' },
  { title: 'The corner of your community you love most', hint: 'A street, a market, a view or a quiet place you keep returning to.' },
  { title: 'Something you made with your hands', hint: 'A meal, a sketch, a fix, a gift. The process counts too.' },
  { title: 'A person or place you are grateful for', hint: 'Ask before sharing someone’s face, and keep it kind.' },
  { title: 'Your view right now', hint: 'Wherever today has placed you. No staging required.' },
  { title: 'A colour that keeps showing up in your day', hint: 'Find it around you and share it with the room.' },
  { title: 'Something that made you laugh this week', hint: 'Recreate the scene or show the thing itself.' },
  { title: 'A daily ritual that grounds you', hint: 'Morning, midday or late at night — show the small habit.' },
  { title: 'The meal that tastes like home', hint: 'The plate, the pot, the market run. Tell the story with it.' },
  { title: 'A place in your city worth a detour', hint: 'A real recommendation, not a perfect performance.' },
  { title: 'Something you are quietly proud of', hint: 'A project, a habit, a plant you kept alive.' },
  { title: 'A photo that sums up your week', hint: 'One frame that captures the last seven days.' },
  { title: 'A hobby that keeps you grounded', hint: 'Show the tools, the mess or the finished thing.' },
  { title: 'Your favourite way to slow down', hint: 'A drink, a walk, a record, a quiet ritual.' },
];

function plain(document) {
  return document?.toObject ? document.toObject() : document;
}

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

function defaultConfig() {
  return {
    ...DEFAULT_CONFIG,
    activityKinds: [...DEFAULT_CONFIG.activityKinds],
  };
}

export function serializeCommunityStreakConfig(streak) {
  const document = plain(streak);
  return {
    enabled: document?.enabled !== false,
    activityKinds: Array.isArray(document?.activityKinds)
      ? [...new Set(document.activityKinds)]
      : [...DEFAULT_CONFIG.activityKinds],
    thresholdType: document?.thresholdType === 'count' ? 'count' : 'percent',
    thresholdValue: Number.isFinite(Number(document?.thresholdValue))
      ? Number(document.thresholdValue)
      : DEFAULT_CONFIG.thresholdValue,
    notifyDaily: document?.notifyDaily !== false,
  };
}

function effectiveCurrent(streak, referenceDayIndex) {
  if (!streak?.currentCount || !streak.lastCompletedDay) return 0;
  const gap = referenceDayIndex - lagosDayIndex(streak.lastCompletedDay);
  return gap >= 0 && gap <= 1 ? streak.currentCount : 0;
}

export function requiredCommunityStreakMembers(config, activeMembers) {
  const members = Math.max(0, Number(activeMembers) || 0);
  if (!members) return 0;
  const value = Math.max(1, Number(config.thresholdValue) || 1);
  if (config.thresholdType === 'count') return Math.min(members, Math.max(1, Math.round(value)));
  return Math.min(members, Math.max(1, Math.ceil((members * Math.min(100, value)) / 100)));
}

export function communityStreakStatus(streak, config, today) {
  if (!config.enabled) return 'paused';
  const current = effectiveCurrent(streak, lagosDayIndex(today));
  if (streak?.lastCompletedDay === today) return 'active';
  if (current > 0) return 'at_risk';
  return streak?.longestCount ? 'expired' : 'none';
}

export function compactCommunityStreak(streak, now = new Date()) {
  const config = serializeCommunityStreakConfig(streak);
  const today = lagosDayKey(now);
  const current = effectiveCurrent(streak, lagosDayIndex(today));
  const completedToday = streak?.lastCompletedDay === today;
  const status = communityStreakStatus(streak, config, today);
  return {
    day: today,
    enabled: config.enabled,
    current,
    longest: streak?.longestCount || 0,
    active: current > 0,
    completedToday,
    atRisk: config.enabled && current > 0 && !completedToday,
    status,
    lastCompletedDay: streak?.lastCompletedDay || null,
    nextMilestone: COMMUNITY_STREAK_MILESTONES.find((milestone) => milestone > current) || null,
  };
}

export async function getCommunityStreakCompacts(communityIds, now = new Date()) {
  const ids = [...new Set((communityIds || []).filter(Boolean).map(String))];
  const map = new Map();
  if (!ids.length) return map;
  const docs = await CommunityStreak.find({ community: { $in: ids } }).lean();
  const byCommunity = new Map(docs.map((doc) => [String(doc.community), doc]));
  ids.forEach((id) => {
    map.set(id, compactCommunityStreak(byCommunity.get(id) || null, now));
  });
  return map;
}

export function communityDailyChallenge(communityId, day = lagosDayKey()) {
  const index = hashString(`${communityId}:${day}`) % CHALLENGE_PROMPTS.length;
  const prompt = CHALLENGE_PROMPTS[index];
  return {
    id: `${day}-${index}`,
    day,
    title: prompt.title,
    hint: prompt.hint,
  };
}

export async function ensureCommunityStreak(communityId) {
  try {
    return await CommunityStreak.findOneAndUpdate(
      { community: communityId },
      {
        $setOnInsert: {
          community: communityId,
          ...defaultConfig(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    return CommunityStreak.findOne({ community: communityId });
  }
}

async function activeMemberRows(communityId) {
  return CommunityMember.find({ community: communityId, status: 'active' })
    .select('user role')
    .lean();
}

async function activeMembersForCommunity(communityId) {
  const rows = await activeMemberRows(communityId);
  return {
    rows,
    ids: rows.map((row) => String(row.user)),
    set: new Set(rows.map((row) => String(row.user))),
  };
}

function profilePhoto(profile) {
  return (
    profile?.photos?.find((photo) => photo.isPrimary)?.url ||
    profile?.photos?.[0]?.url ||
    null
  );
}

export async function getCommunityStreakPublic(communityOrId, now = new Date()) {
  const communityId = communityOrId?._id || communityOrId;
  const today = lagosDayKey(now);
  const [streak, members, todayActivities] = await Promise.all([
    CommunityStreak.findOne({ community: communityId }).lean(),
    activeMemberRows(communityId),
    CommunityStreakActivity.find({ community: communityId, day: today }).select('user').lean(),
  ]);
  const config = serializeCommunityStreakConfig(streak);
  const activeIds = new Set(members.map((member) => String(member.user)));
  const participants = new Set(
    todayActivities
      .map((activity) => String(activity.user))
      .filter((userId) => activeIds.has(userId))
  );
  const activeMembers = activeIds.size;
  const requiredMembers = requiredCommunityStreakMembers(config, activeMembers);
  const compact = compactCommunityStreak(streak, now);
  return {
    ...compact,
    participantsToday: participants.size,
    requiredMembers,
    activeMembers,
    percentToday: activeMembers ? Math.round((participants.size / activeMembers) * 100) : 0,
  };
}

export async function getCommunityStreakSummary(communityOrId, viewerId = null, now = new Date()) {
  const communityId = communityOrId?._id || communityOrId;
  const today = lagosDayKey(now);
  const since = shiftDayKey(today, -29);
  const [streak, memberRows, activityRows] = await Promise.all([
    CommunityStreak.findOne({ community: communityId }).lean(),
    activeMemberRows(communityId),
    CommunityStreakActivity.find({
      community: communityId,
      day: { $gte: since, $lte: today },
    })
      .select('user day kinds firstAt lastAt')
      .lean(),
  ]);

  const config = serializeCommunityStreakConfig(streak);
  const activeIds = new Set(memberRows.map((member) => String(member.user)));
  const activeMembers = activeIds.size;
  const requiredMembers = requiredCommunityStreakMembers(config, activeMembers);
  const usefulRows = activityRows.filter((activity) => activeIds.has(String(activity.user)));
  const todayRows = usefulRows.filter((activity) => activity.day === today);
  const todayParticipants = new Set(todayRows.map((activity) => String(activity.user)));
  const viewerIdString = viewerId ? String(viewerId) : null;
  const viewerActivity = viewerIdString
    ? todayRows.find((activity) => String(activity.user) === viewerIdString) || null
    : null;
  const viewerKinds = viewerActivity?.kinds || [];
  const completedToday = streak?.lastCompletedDay === today;
  const current = effectiveCurrent(streak, lagosDayIndex(today));
  const status = communityStreakStatus(streak, config, today);
  const nextMilestone = COMMUNITY_STREAK_MILESTONES.find((milestone) => milestone > current) || null;

  const dayCounts = new Map();
  usefulRows.forEach((activity) => {
    const users = dayCounts.get(activity.day) || new Set();
    users.add(String(activity.user));
    dayCounts.set(activity.day, users);
  });
  const recentDays = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const day = shiftDayKey(today, offset);
    const participants = dayCounts.get(day)?.size || 0;
    recentDays.push({
      day,
      isToday: offset === 0,
      participants,
      requiredMembers,
      percent: activeMembers ? Math.round((participants / activeMembers) * 100) : 0,
      qualified: participants >= requiredMembers && requiredMembers > 0,
    });
  }

  const leaderboardCounts = new Map();
  usefulRows.forEach((activity) => {
    const key = String(activity.user);
    leaderboardCounts.set(key, (leaderboardCounts.get(key) || 0) + 1);
  });
  const ranked = [...leaderboardCounts.entries()]
    .map(([userId, count]) => ({ userId, count }))
    .sort((first, second) => second.count - first.count || first.userId.localeCompare(second.userId));
  const viewerRankIndex = viewerIdString
    ? ranked.findIndex((entry) => entry.userId === viewerIdString)
    : -1;
  const visibleLeaderboard = ranked.slice(0, 10);
  const profileIds = new Set(visibleLeaderboard.map((entry) => entry.userId));
  if (viewerIdString && viewerRankIndex >= 10) profileIds.add(viewerIdString);
  const profiles = profileIds.size
    ? await Profile.find({ user: { $in: [...profileIds] } })
        .select('user firstName lastName photos')
        .lean()
    : [];
  const profileMap = new Map(profiles.map((profile) => [String(profile.user), profile]));
  const leaderboard = visibleLeaderboard.map((entry) => {
    const profile = profileMap.get(entry.userId);
    return {
      userId: entry.userId,
      firstName: profile?.firstName || 'EKORA member',
      lastInitial: profile?.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
      photo: profilePhoto(profile),
      count: entry.count,
      isYou: entry.userId === viewerIdString,
    };
  });
  const viewerEntry =
    viewerIdString && viewerRankIndex >= 0
      ? {
          rank: viewerRankIndex + 1,
          count: ranked[viewerRankIndex].count,
          inTopTen: viewerRankIndex < 10,
        }
      : null;

  const challenge = communityDailyChallenge(communityId, today);

  return {
    day: today,
    enabled: config.enabled,
    current,
    longest: streak?.longestCount || 0,
    active: current > 0,
    completedToday,
    atRisk: config.enabled && current > 0 && !completedToday,
    status,
    lastCompletedDay: streak?.lastCompletedDay || null,
    currentStartDay: streak?.currentStartDay || null,
    lastExtendedAt: streak?.lastExtendedAt || null,
    nextMilestone,
    daysToNextMilestone: nextMilestone ? nextMilestone - current : 0,
    milestones: COMMUNITY_STREAK_MILESTONES,
    milestonesThisRun: streak?.milestonesThisRun || [],
    activeMembers,
    requiredMembers,
    participantsToday: todayParticipants.size,
    percentToday: activeMembers ? Math.round((todayParticipants.size / activeMembers) * 100) : 0,
    config,
    activityTypes: COMMUNITY_STREAK_ACTIVITY_TYPES.map((type) => ({
      ...type,
      enabled: config.activityKinds.includes(type.value),
    })),
    today: {
      day: today,
      participants: todayParticipants.size,
      requiredMembers,
      percent: activeMembers ? Math.round((todayParticipants.size / activeMembers) * 100) : 0,
      qualified: requiredMembers > 0 && todayParticipants.size >= requiredMembers,
      complete: completedToday,
      you: {
        participated: Boolean(viewerActivity),
        kinds: viewerKinds,
        checkedIn: viewerKinds.includes('check_in'),
        challengeDone: viewerKinds.includes('group_challenge'),
        photoDone: viewerKinds.includes('photo_challenge'),
      },
    },
    challenge: {
      ...challenge,
      photoEnabled: config.activityKinds.includes('photo_challenge'),
      groupEnabled: config.activityKinds.includes('group_challenge'),
      photoDoneByYou: viewerKinds.includes('photo_challenge'),
      groupDoneByYou: viewerKinds.includes('group_challenge'),
    },
    recentDays,
    leaderboard,
    viewerRank: viewerEntry,
    leaderboardWindowDays: 30,
  };
}

async function notifyCommunityMembers(communityId, { title, body, link, actor = null }) {
  const members = await CommunityMember.find({ community: communityId, status: 'active' })
    .select('user')
    .lean();
  await Promise.allSettled(
    members.map((member) =>
      createNotification({
        recipient: member.user,
        actor,
        type: 'streak',
        title,
        body,
        link,
      })
    )
  );
}

async function emitStreakUpdate(communityId, now = new Date()) {
  const publicStreak = await getCommunityStreakPublic(communityId, now);
  emitToCommunity(communityId, 'community:streak:updated', {
    communityId: String(communityId),
    streak: publicStreak,
  });
  return publicStreak;
}

async function completeCommunityDay(
  community,
  day,
  { now = new Date(), participants = 0, activeMembers = 0, requiredMembers = 0 } = {}
) {
  const communityId = community._id || community;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    let streak = await CommunityStreak.findOne({ community: communityId });
    if (!streak) {
      try {
        streak = await CommunityStreak.create({
          community: communityId,
          ...defaultConfig(),
        });
      } catch (error) {
        if (error.code === 11000) continue;
        throw error;
      }
    }

    if (streak.lastCompletedDay === day) {
      return { streak, extended: false, milestone: null, count: streak.currentCount || 0 };
    }

    const dayIndex = lagosDayIndex(day);
    const previousIndex = streak.lastCompletedDay ? lagosDayIndex(streak.lastCompletedDay) : null;
    const continues =
      previousIndex !== null &&
      dayIndex - previousIndex === 1 &&
      effectiveCurrent(streak, dayIndex) > 0;
    const count = continues ? streak.currentCount + 1 : 1;
    const milestone =
      COMMUNITY_STREAK_MILESTONES.includes(count) && !streak.milestonesThisRun.includes(count)
        ? count
        : null;

    streak.currentCount = count;
    streak.currentStartDay = continues
      ? streak.currentStartDay || shiftDayKey(day, -(count - 1))
      : day;
    streak.lastCompletedDay = day;
    streak.lastExtendedAt = now;
    streak.longestCount = Math.max(streak.longestCount || 0, count);
    streak.nudgeDay = day;
    if (count === 1) streak.milestonesThisRun = [];
    if (milestone) streak.milestonesThisRun.push(milestone);

    try {
      await streak.save();
    } catch (error) {
      if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
      throw error;
    }

    const link = `/communities/${communityId}?tab=streak`;
    const title = milestone
      ? `🔥 ${community.name} reached a ${milestone}-day milestone`
      : count === 1
        ? `🔥 A new community streak started in ${community.name}`
        : `🔥 ${community.name} kept its ${count}-day streak`;
    const body =
      participants && activeMembers
        ? `${participants} of ${activeMembers} members participated today. ${
            milestone ? 'The room showed up together.' : 'The flame is still lit.'
          }`
        : 'The community showed up together today. The flame is still lit.';
    await notifyCommunityMembers(communityId, { title, body, link });
    const publicStreak = await emitStreakUpdate(communityId, now);
    return { streak, extended: true, milestone, count, publicStreak };
  }

  const fallback = await CommunityStreak.findOne({ community: communityId });
  return {
    streak: fallback,
    extended: false,
    milestone: null,
    count: fallback?.currentCount || 0,
  };
}

export async function evaluateCommunityDay(
  communityOrId,
  { now = new Date(), day = lagosDayKey(now) } = {}
) {
  const community =
    communityOrId && communityOrId.name
      ? communityOrId
      : await Community.findOne({ _id: communityOrId, status: 'active' });
  if (!community) return { extended: false, milestone: null, count: 0 };
  const [streak, members, activities] = await Promise.all([
    CommunityStreak.findOne({ community: community._id }).lean(),
    activeMemberRows(community._id),
    CommunityStreakActivity.find({ community: community._id, day }).select('user').lean(),
  ]);
  const config = serializeCommunityStreakConfig(streak);
  if (!config.enabled) return { extended: false, milestone: null, count: 0 };
  const activeIds = new Set(members.map((member) => String(member.user)));
  const participants = new Set(
    activities.map((activity) => String(activity.user)).filter((userId) => activeIds.has(userId))
  );
  const requiredMembers = requiredCommunityStreakMembers(config, activeIds.size);
  if (!requiredMembers || participants.size < requiredMembers) {
    return {
      extended: false,
      milestone: null,
      count: effectiveCurrent(streak, lagosDayIndex(day)),
      participants: participants.size,
      requiredMembers,
      activeMembers: activeIds.size,
    };
  }
  const result = await completeCommunityDay(community, day, {
    now,
    participants: participants.size,
    activeMembers: activeIds.size,
    requiredMembers,
  });
  return {
    ...result,
    participants: participants.size,
    requiredMembers,
    activeMembers: activeIds.size,
  };
}

export async function recordCommunityStreakActivity({
  community,
  user,
  kind,
  now = new Date(),
  strict = true,
}) {
  if (!COMMUNITY_STREAK_ACTIVITY_VALUES.includes(kind)) {
    throw new AppError('That activity cannot count toward a community streak.', 422, 'VALIDATION_ERROR');
  }
  const communityId = community._id || community;
  const streak = await CommunityStreak.findOne({ community: communityId }).lean();
  const config = serializeCommunityStreakConfig(streak);
  if (!config.enabled) {
    if (strict) {
      throw new AppError('This community has paused its streak.', 403, 'COMMUNITY_STREAK_DISABLED');
    }
    return { skipped: true, recorded: false, changed: false, kindAdded: false };
  }
  if (!config.activityKinds.includes(kind)) {
    if (strict) {
      throw new AppError(
        'That activity is not part of this community’s streak right now.',
        422,
        'COMMUNITY_STREAK_KIND_DISABLED'
      );
    }
    return { skipped: true, recorded: false, changed: false, kindAdded: false };
  }

  const day = lagosDayKey(now);
  let activity = await CommunityStreakActivity.findOne({
    community: communityId,
    user,
    day,
  });
  let recorded = false;
  let kindAdded = false;

  if (!activity) {
    try {
      activity = await CommunityStreakActivity.create({
        community: communityId,
        user,
        day,
        kinds: [kind],
        firstAt: now,
        lastAt: now,
      });
      recorded = true;
      kindAdded = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      activity = await CommunityStreakActivity.findOne({ community: communityId, user, day });
    }
  } else if (!activity.kinds.includes(kind)) {
    const update = await CommunityStreakActivity.updateOne(
      { _id: activity._id, kinds: { $ne: kind } },
      { $addToSet: { kinds: kind }, $set: { lastAt: now } }
    );
    kindAdded = update.modifiedCount > 0;
    if (kindAdded) activity.kinds.push(kind);
  }

  const alreadyRecorded = !recorded && !kindAdded;
  const evaluation =
    recorded || kindAdded
      ? await evaluateCommunityDay(community, { now, day })
      : { extended: false, milestone: null, count: 0 };
  if (!evaluation.extended && kindAdded) {
    await emitStreakUpdate(communityId, now);
  }

  return {
    skipped: false,
    recorded,
    kindAdded,
    changed: recorded || kindAdded,
    alreadyRecorded,
    completedToday: Boolean(evaluation.extended),
    milestone: evaluation.milestone || null,
    count: evaluation.count || 0,
    participantsToday: evaluation.participants ?? null,
    requiredMembers: evaluation.requiredMembers ?? null,
  };
}

export async function updateCommunityStreakSettings(community, patch, { now = new Date() } = {}) {
  const streak = await ensureCommunityStreak(community._id);
  const entries = Object.entries(patch || {});
  entries.forEach(([key, value]) => {
    streak[key] = value;
  });
  if (streak.enabled && !streak.activityKinds.length) {
    throw new AppError(
      'Choose at least one activity that counts toward the streak.',
      422,
      'VALIDATION_ERROR'
    );
  }
  if (streak.thresholdType === 'percent' && streak.thresholdValue > 100) {
    throw new AppError('A percentage threshold cannot be above 100.', 422, 'VALIDATION_ERROR');
  }
  await streak.save();
  if (streak.enabled) {
    await evaluateCommunityDay(community, { now });
  }
  await emitStreakUpdate(community._id, now);
  return streak;
}

let maintenanceRunning = false;

async function expireCommunityStreak(streak, community, now) {
  const previousCount = streak.currentCount;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const current = attempt === 0 ? streak : await CommunityStreak.findById(streak._id);
    if (!current) return null;
    if (current.lastCompletedDay === null || current.currentCount === 0) return current;
    current.currentCount = 0;
    current.currentStartDay = null;
    current.lastCompletedDay = null;
    current.milestonesThisRun = [];
    current.lastExpiredDay = lagosDayKey(now);
    try {
      await current.save();
    } catch (error) {
      if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
      throw error;
    }
    if (previousCount > 0) {
      await notifyCommunityMembers(streak.community, {
        title: `The ${previousCount}-day streak in ${community.name} ended`,
        body: 'A missed day broke the chain. Today’s activity can start a new flame for everyone.',
        link: `/communities/${community._id}?tab=streak`,
      });
      await emitStreakUpdate(community._id, now);
    }
    return current;
  }
  return null;
}

export async function processCommunityStreakMaintenance({ now = new Date() } = {}) {
  if (maintenanceRunning) return { expired: 0, reminded: 0, completed: 0 };
  maintenanceRunning = true;
  let expired = 0;
  let reminded = 0;
  let completed = 0;
  try {
    const today = lagosDayKey(now);
    const todayIndex = lagosDayIndex(today);
    const hour = lagosHour(now);
    const streaks = await CommunityStreak.find({ enabled: true });
    if (!streaks.length) return { expired, reminded, completed };

    const communities = await Community.find({
      _id: { $in: streaks.map((streak) => streak.community) },
      status: 'active',
    })
      .select('name slug')
      .lean();
    const communityMap = new Map(communities.map((community) => [String(community._id), community]));

    for (const streak of streaks) {
      const community = communityMap.get(String(streak.community));
      if (!community) continue;
      const [members, activities] = await Promise.all([
        activeMemberRows(community._id),
        CommunityStreakActivity.find({ community: community._id, day: today }).select('user').lean(),
      ]);
      const activeIds = new Set(members.map((member) => String(member.user)));
      const participants = new Set(
        activities.map((activity) => String(activity.user)).filter((userId) => activeIds.has(userId))
      );
      const config = serializeCommunityStreakConfig(streak);
      const requiredMembers = requiredCommunityStreakMembers(config, activeIds.size);

      if (streak.lastCompletedDay) {
        const gap = todayIndex - lagosDayIndex(streak.lastCompletedDay);
        if (gap >= 2) {
          await expireCommunityStreak(streak, community, now);
          expired += 1;
        }
      }

      const fresh = await CommunityStreak.findById(streak._id).lean();
      if (!fresh || fresh.lastCompletedDay === today) continue;
      const current = effectiveCurrent(fresh, todayIndex);

      if (requiredMembers > 0 && participants.size >= requiredMembers) {
        const result = await completeCommunityDay(community, today, {
          now,
          participants: participants.size,
          activeMembers: activeIds.size,
          requiredMembers,
        });
        if (result.extended) completed += 1;
        continue;
      }

      const shouldRemind =
        hour >= COMMUNITY_STREAK_REMINDER_HOUR &&
        config.notifyDaily &&
        fresh.nudgeDay !== today &&
        (current > 0 || participants.size > 0);
      if (!shouldRemind) continue;

      const missing = Math.max(0, requiredMembers - participants.size);
      fresh.nudgeDay = today;
      try {
        await fresh.save();
      } catch (error) {
        if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
        throw error;
      }
      reminded += 1;
      await notifyCommunityMembers(community._id, {
        title:
          current > 0
            ? `Keep ${community.name}’s ${current}-day streak alive`
            : `Start today’s streak in ${community.name}`,
        body:
          missing > 0
            ? `${participants.size} of ${activeIds.size} members have participated. ${missing} more ${
                missing === 1 ? 'member is' : 'members are'
              } needed before midnight.`
            : 'The room only needs one more contribution to keep the flame alive today.',
        link: `/communities/${community._id}?tab=streak`,
      });
    }
  } finally {
    maintenanceRunning = false;
  }
  return { expired, reminded, completed };
}

export function startCommunityStreakScheduler() {
  const run = () => {
    processCommunityStreakMaintenance()
      .then(({ expired, reminded, completed }) => {
        if (expired) {
          console.log(
            `[community-streaks] expired ${expired} streak${expired === 1 ? '' : 's'}.`
          );
        }
        if (reminded) {
          console.log(
            `[community-streaks] sent ${reminded} daily reminder${reminded === 1 ? '' : 's'}.`
          );
        }
        if (completed) {
          console.log(
            `[community-streaks] completed ${completed} delayed day${completed === 1 ? '' : 's'}.`
          );
        }
      })
      .catch((error) =>
        console.error('[community-streaks] maintenance failed:', error.message)
      );
  };
  run();
  const timer = setInterval(run, MAINTENANCE_INTERVAL_MS);
  timer.unref?.();
  return timer;
}
