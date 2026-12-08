import Profile from '../models/Profile.js';
import Streak from '../models/Streak.js';
import StreakActivity from '../models/StreakActivity.js';
import { createNotification } from './notificationService.js';
import { emitToUser } from '../sockets/emitter.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Nigeria observes West Africa Time (UTC+1) all year, with no daylight saving.
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export const STREAK_MILESTONES = Object.freeze([3, 7, 14, 30, 60, 100, 365]);
export const STREAK_NUDGE_HOUR = 9;
export const STREAK_WARNING_HOUR = 21;
const MAINTENANCE_INTERVAL_MS = 10 * 60 * 1000;

const PHOTO_CHALLENGE_PROMPTS = [
  { title: 'A place that feels like home', hint: 'A corner, a view, or somewhere you keep returning to.' },
  { title: 'The meal you would cook for someone', hint: 'Show the plate, the process, or the market run.' },
  { title: 'Something small that made you smile', hint: 'It does not have to be big or beautiful. Just real.' },
  { title: 'A corner of your space you love', hint: 'A shelf, a window, a chair, or whatever feels like yours.' },
  { title: 'Your view right now', hint: 'Wherever today has placed you.' },
  { title: 'A photo that sums up your week', hint: 'One frame that captures the last seven days.' },
  { title: 'Something you are quietly proud of', hint: 'A project, a habit, a plant you kept alive.' },
  { title: 'A hobby that keeps you grounded', hint: 'Show the tools, the mess, or the finished thing.' },
  { title: 'Your favourite way to slow down', hint: 'A drink, a walk, a record, a quiet ritual.' },
  { title: 'A colour you are drawn to today', hint: 'Find it around you and share it.' },
  { title: 'The last thing that made you laugh', hint: 'Recreate it, or show the scene.' },
  { title: 'A daily ritual you never skip', hint: 'Morning, midday, or late at night.' },
  { title: 'Somewhere you would take a first date', hint: 'A real place, not a perfect performance.' },
  { title: 'Your favourite thing about Lagos', hint: 'The food, the chaos, the water, the people.' },
];

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

export function lagosDayKey(date = new Date()) {
  return new Date(date.getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
}

export function lagosDayIndex(value = new Date()) {
  const timestamp =
    typeof value === 'string' ? Date.parse(`${value}T00:00:00.000Z`) : value.getTime() + LAGOS_OFFSET_MS;
  return Math.floor(timestamp / DAY_MS);
}

export function shiftDayKey(dayKey, days) {
  return new Date(Date.parse(`${dayKey}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

// Noon in Lagos (11:00 UTC) is safely inside the intended calendar day.
export function lagosDayAtNoon(dayKey) {
  return new Date(`${dayKey}T11:00:00.000Z`);
}

export function lagosHour(date = new Date()) {
  return new Date(date.getTime() + LAGOS_OFFSET_MS).getUTCHours();
}

export function getDailyChallenge(conversationId, day = lagosDayKey()) {
  const prompt = PHOTO_CHALLENGE_PROMPTS[hashString(`${conversationId}:${day}`) % PHOTO_CHALLENGE_PROMPTS.length];
  return {
    id: `${day}-${hashString(`${conversationId}:${day}`) % PHOTO_CHALLENGE_PROMPTS.length}`,
    day,
    title: prompt.title,
    hint: prompt.hint,
  };
}

function effectiveCurrent(streak, referenceDayIndex) {
  if (!streak?.currentCount || !streak.lastCompletedDay) return 0;
  const gap = referenceDayIndex - lagosDayIndex(streak.lastCompletedDay);
  return gap >= 0 && gap <= 1 ? streak.currentCount : 0;
}

export function serializeCompactStreak(streak, now = new Date()) {
  const today = lagosDayKey(now);
  const current = effectiveCurrent(streak, lagosDayIndex(today));
  const active = current > 0;
  const completedToday = streak?.lastCompletedDay === today;
  return {
    day: today,
    current,
    longest: streak?.longestCount || 0,
    active,
    atRisk: active && !completedToday,
    status: active ? (completedToday ? 'active' : 'at_risk') : streak?.longestCount ? 'expired' : 'none',
    lastCompletedDay: streak?.lastCompletedDay || null,
    nextMilestone: STREAK_MILESTONES.find((milestone) => milestone > current) || null,
  };
}

export async function getStreakSummary(conversation, userId, now = new Date()) {
  const participants = conversation.participants.map(String);
  const viewerId = String(userId);
  const partnerId = participants.find((participant) => participant !== viewerId) || null;
  const today = lagosDayKey(now);
  const weekStart = shiftDayKey(today, -6);

  const [streak, activities] = await Promise.all([
    Streak.findOne({ conversation: conversation._id }).lean(),
    StreakActivity.find({
      conversation: conversation._id,
      day: { $gte: weekStart, $lte: today },
    })
      .select('user day kind challengePrompt')
      .lean(),
  ]);

  const byDay = new Map();
  activities.forEach((activity) => {
    const entry = byDay.get(activity.day) || [];
    entry.push(activity);
    byDay.set(activity.day, entry);
  });

  const todayActivities = byDay.get(today) || [];
  const mine = todayActivities.find((activity) => String(activity.user) === viewerId) || null;
  const partner = partnerId
    ? todayActivities.find((activity) => String(activity.user) === partnerId) || null
    : null;
  const current = effectiveCurrent(streak, lagosDayIndex(today));
  const active = current > 0;
  const completeToday = Boolean(mine && partner);
  const status = active
    ? completeToday
      ? 'active'
      : 'at_risk'
    : mine || partner
      ? 'pending'
      : streak?.longestCount
        ? 'expired'
        : 'none';
  const nextMilestone = STREAK_MILESTONES.find((milestone) => milestone > current) || null;
  const challenge = getDailyChallenge(conversation._id, today);
  const recentDays = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const day = shiftDayKey(today, offset);
    const dayActivities = byDay.get(day) || [];
    const mineActivity = dayActivities.find((activity) => String(activity.user) === viewerId) || null;
    const partnerActivity = partnerId
      ? dayActivities.find((activity) => String(activity.user) === partnerId) || null
      : null;
    recentDays.push({
      day,
      isToday: offset === 0,
      complete: Boolean(mineActivity && partnerActivity),
      mine: Boolean(mineActivity),
      partner: Boolean(partnerActivity),
      mineKind: mineActivity?.kind || null,
      partnerKind: partnerActivity?.kind || null,
    });
  }

  return {
    day: today,
    current,
    longest: streak?.longestCount || 0,
    active,
    atRisk: active && !completeToday,
    status,
    completeToday,
    lastCompletedDay: streak?.lastCompletedDay || null,
    currentStartDay: streak?.currentStartDay || null,
    lastExtendedAt: streak?.lastExtendedAt || null,
    nextMilestone,
    daysToNextMilestone: nextMilestone ? nextMilestone - current : 0,
    milestones: STREAK_MILESTONES,
    today: {
      day: today,
      any: Boolean(mine || partner),
      complete: completeToday,
      you: {
        qualified: Boolean(mine),
        kind: mine?.kind || null,
        challengeDone: mine?.kind === 'photo_challenge',
      },
      partner: {
        qualified: Boolean(partner),
        kind: partner?.kind || null,
        challengeDone: partner?.kind === 'photo_challenge',
      },
    },
    challenge: {
      ...challenge,
      doneByYou: mine?.kind === 'photo_challenge',
      doneByPartner: partner?.kind === 'photo_challenge',
      completed: mine?.kind === 'photo_challenge' && partner?.kind === 'photo_challenge',
    },
    recentDays,
  };
}

async function profileNames(participants) {
  const profiles = await Profile.find({ user: { $in: participants } })
    .select('user firstName')
    .lean();
  return new Map(profiles.map((profile) => [String(profile.user), profile.firstName]));
}

function milestoneBody(count) {
  if (count === 3) return 'Three days of choosing each other. Your streak is officially alive.';
  if (count === 7) return 'A full week of showing up for each other. The flame is yours.';
  if (count === 14) return 'Two weeks of daily connection. That is worth celebrating.';
  if (count === 30) return 'Thirty days of keeping the flame alive. A real milestone.';
  if (count === 60) return 'Sixty days of showing up. Your consistency is rare.';
  if (count === 100) return 'One hundred days of daily connection. That is extraordinary.';
  if (count === 365) return 'A full year of showing up for each other. Absolutely remarkable.';
  return `You and your match have kept this streak alive for ${count} days.`;
}

async function sendMilestoneNotifications(conversation, count) {
  const participants = conversation.participants.map(String);
  const names = await profileNames(participants);
  const link = `/messages/${conversation._id}`;
  await Promise.all(
    participants.map((recipient, index) => {
      const other = participants[index === 0 ? 1 : 0];
      const otherName = names.get(other) || 'your match';
      return createNotification({
        recipient,
        actor: other,
        type: 'streak',
        title: `🔥 ${count}-day streak with ${otherName}`,
        body: milestoneBody(count),
        link,
      });
    })
  );
}

async function sendExpiredNotifications(conversation, count) {
  const participants = conversation.participants.map(String);
  const names = await profileNames(participants);
  const link = `/messages/${conversation._id}`;
  await Promise.all(
    participants.map((recipient, index) => {
      const other = participants[index === 0 ? 1 : 0];
      const otherName = names.get(other) || 'your match';
      return createNotification({
        recipient,
        actor: other,
        type: 'streak',
        title: `Your ${count}-day streak with ${otherName} ended`,
        body: 'A new flame is one message away. Start again today with a message or a photo.',
        link,
      });
    })
  );
}

async function sendTurnNudge(conversation, recipient, count) {
  const participants = conversation.participants.map(String);
  const other = participants.find((participant) => participant !== String(recipient));
  if (!other) return;
  const names = await profileNames(participants);
  const otherName = names.get(other) || 'your match';
  await createNotification({
    recipient,
    actor: other,
    type: 'streak',
    title: `Your ${count}-day streak is waiting on you`,
    body: `${otherName} has checked in today. A message or photo from you keeps the flame alive.`,
    link: `/messages/${conversation._id}`,
  });
}

async function sendWarningNotifications(conversation, count, qualifiedUsers) {
  const participants = conversation.participants.map(String);
  const names = await profileNames(participants);
  const link = `/messages/${conversation._id}`;
  await Promise.all(
    participants.map((recipient, index) => {
      const other = participants[index === 0 ? 1 : 0];
      const otherName = names.get(other) || 'your match';
      const hasQualified = qualifiedUsers.has(recipient);
      return createNotification({
        recipient,
        actor: other,
        type: 'streak',
        title: hasQualified
          ? `Your ${count}-day streak is waiting on ${otherName}`
          : `Your ${count}-day streak with ${otherName} is at risk`,
        body: hasQualified
          ? `${otherName} has not checked in today. A gentle nudge before midnight keeps your streak alive.`
          : 'Send a message or a photo today to keep the flame alive. You have until midnight.',
        link,
      });
    })
  );
}

async function ensureStreak(conversation) {
  const existing = await Streak.findOne({ conversation: conversation._id });
  if (existing) return existing;
  try {
    return await Streak.create({
      conversation: conversation._id,
      participants: conversation.participants,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return Streak.findOne({ conversation: conversation._id });
  }
}

async function completeReciprocalDay(conversation, day, now) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    let streak = await Streak.findOne({ conversation: conversation._id });
    if (!streak) {
      try {
        streak = await Streak.create({
          conversation: conversation._id,
          participants: conversation.participants,
        });
      } catch (error) {
        if (error.code === 11000) continue;
        throw error;
      }
    }

    if (streak.lastCompletedDay === day) {
      return { streak, milestone: null, extended: false };
    }

    const dayIndex = lagosDayIndex(day);
    const previousIndex = streak.lastCompletedDay ? lagosDayIndex(streak.lastCompletedDay) : null;
    const continues = previousIndex !== null && dayIndex - previousIndex === 1 && effectiveCurrent(streak, dayIndex) > 0;
    const count = continues ? streak.currentCount + 1 : 1;
    const milestone =
      STREAK_MILESTONES.includes(count) && !streak.milestonesThisRun.includes(count) ? count : null;

    streak.currentCount = count;
    streak.currentStartDay = continues ? streak.currentStartDay || day : day;
    streak.lastCompletedDay = day;
    streak.lastExtendedAt = now;
    streak.longestCount = Math.max(streak.longestCount || 0, count);
    if (count === 1) streak.milestonesThisRun = [];
    if (milestone) streak.milestonesThisRun.push(milestone);

    try {
      await streak.save();
    } catch (error) {
      if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
      throw error;
    }

    if (milestone) await sendMilestoneNotifications(conversation, milestone);
    return { streak, milestone, extended: true };
  }

  const fallback = await Streak.findOne({ conversation: conversation._id });
  return { streak: fallback, milestone: null, extended: false };
}

async function broadcastStreak(conversation, { milestone = null, now = new Date() } = {}) {
  const participants = conversation.participants.map(String);
  const summaries = await Promise.all(
    participants.map((participant) => getStreakSummary(conversation, participant, now))
  );
  participants.forEach((participant, index) => {
    emitToUser(participant, 'streak:updated', {
      conversationId: String(conversation._id),
      streak: summaries[index],
      milestone,
    });
  });
  return summaries;
}

export async function recordStreakActivity({
  conversation,
  user,
  kind = 'text',
  messageId = null,
  challenge = false,
  now = new Date(),
}) {
  const day = lagosDayKey(now);
  const activityKind = challenge ? 'photo_challenge' : kind;
  const challengePrompt = challenge ? getDailyChallenge(conversation._id, day).title : '';
  let created = false;
  let challengeUpdated = false;

  const existing = await StreakActivity.findOne({
    conversation: conversation._id,
    user,
    day,
  });

  if (!existing) {
    try {
      await StreakActivity.create({
        conversation: conversation._id,
        user,
        day,
        kind: activityKind,
        message: messageId,
        challengePrompt,
        at: now,
      });
      created = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  } else if (challenge && existing.kind !== 'photo_challenge') {
    existing.kind = 'photo_challenge';
    existing.challengePrompt = challengePrompt;
    existing.at = now;
    await existing.save();
    challengeUpdated = true;
  }

  const dailyActivities = await StreakActivity.find({
    conversation: conversation._id,
    day,
  })
    .select('user kind')
    .lean();
  const qualifiedUsers = new Set(dailyActivities.map((activity) => String(activity.user)));
  const reciprocal = conversation.participants.every((participant) =>
    qualifiedUsers.has(String(participant))
  );

  let result = { milestone: null, extended: false };
  if (reciprocal) {
    result = await completeReciprocalDay(conversation, day, now);
  } else {
    await ensureStreak(conversation);
  }

  const summary = await getStreakSummary(conversation, user, now);
  if (created || challengeUpdated || result.extended || result.milestone) {
    await broadcastStreak(conversation, { milestone: result.milestone, now });
  }

  return {
    summary,
    milestone: result.milestone,
    extended: result.extended,
    created,
    qualifiedToday: qualifiedUsers.has(String(user)),
  };
}

let maintenanceRunning = false;

export async function processStreakMaintenance({ now = new Date() } = {}) {
  if (maintenanceRunning) return { expired: 0, warned: 0, nudged: 0 };
  maintenanceRunning = true;
  let expired = 0;
  let warned = 0;
  let nudged = 0;
  try {
    const today = lagosDayKey(now);
    const todayIndex = lagosDayIndex(today);
    const hour = lagosHour(now);
    const streaks = await Streak.find({
      currentCount: { $gt: 0 },
      lastCompletedDay: { $ne: null },
    });

    for (const streak of streaks) {
      const conversation = { _id: streak.conversation, participants: streak.participants };
      const lastIndex = lagosDayIndex(streak.lastCompletedDay);
      const gap = todayIndex - lastIndex;

      if (gap >= 2) {
        const previousCount = streak.currentCount;
        streak.currentCount = 0;
        streak.currentStartDay = null;
        streak.lastCompletedDay = null;
        streak.milestonesThisRun = [];
        streak.lastExpiredDay = today;
        try {
          await streak.save();
        } catch (error) {
          if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
          throw error;
        }
        expired += 1;
        await sendExpiredNotifications(conversation, previousCount);
        await broadcastStreak(conversation, { now });
        continue;
      }

      if (gap === 1) {
        const todayActivities = await StreakActivity.find({
          conversation: streak.conversation,
          day: today,
        })
          .select('user')
          .lean();
        const qualifiedUsers = new Set(todayActivities.map((activity) => String(activity.user)));
        const complete = streak.participants.every((participant) =>
          qualifiedUsers.has(String(participant))
        );
        if (complete) continue;

        if (hour >= STREAK_WARNING_HOUR && streak.warningDay !== today) {
          streak.warningDay = today;
          try {
            await streak.save();
          } catch (error) {
            if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
            throw error;
          }
          warned += 1;
          await sendWarningNotifications(conversation, streak.currentCount, qualifiedUsers);
          continue;
        }

        // A warmer daytime nudge is sent only when exactly one person has
        // checked in, so the other knows the flame is waiting on them.
        if (
          hour >= STREAK_NUDGE_HOUR &&
          hour < STREAK_WARNING_HOUR &&
          qualifiedUsers.size === 1 &&
          streak.nudgeDay !== today
        ) {
          const missing = streak.participants
            .map(String)
            .find((participant) => !qualifiedUsers.has(participant));
          if (!missing) continue;
          streak.nudgeDay = today;
          try {
            await streak.save();
          } catch (error) {
            if (error.name === 'VersionError' || error.name === 'ParallelSaveError') continue;
            throw error;
          }
          nudged += 1;
          await sendTurnNudge(conversation, missing, streak.currentCount);
        }
      }
    }
  } finally {
    maintenanceRunning = false;
  }
  return { expired, warned, nudged };
}

export function startStreakScheduler() {
  const run = () => {
    processStreakMaintenance()
      .then(({ expired, warned, nudged }) => {
        if (expired) console.log(`[streaks] expired ${expired} streak${expired === 1 ? '' : 's'}.`);
        if (nudged) console.log(`[streaks] sent ${nudged} streak nudge${nudged === 1 ? '' : 's'}.`);
        if (warned) console.log(`[streaks] sent ${warned} daily streak warning${warned === 1 ? '' : 's'}.`);
      })
      .catch((error) => console.error('[streaks] maintenance failed:', error.message));
  };
  run();
  const timer = setInterval(run, MAINTENANCE_INTERVAL_MS);
  timer.unref?.();
  return timer;
}
