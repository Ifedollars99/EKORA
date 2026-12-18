import Message from '../models/Message.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { MEMBERSHIP_PLANS } from '../utils/constants.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Nigeria observes West Africa Time (UTC+1) all year, with no daylight saving.
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

const startOfLagosDay = (date = new Date()) => {
  const shifted = new Date(date.getTime() + LAGOS_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - LAGOS_OFFSET_MS
  );
};
const startOfUtcMonth = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));

/**
 * Downgrades lapsed memberships and resets monthly boost allowances.
 * Called before premium actions and when the auth profile loads.
 */
export async function refreshMembership(user) {
  if (!user) return user;
  const now = new Date();
  const membership = user.membership || {};
  let changed = false;

  if (
    membership.plan &&
    membership.plan !== 'free' &&
    membership.expiresAt &&
    new Date(membership.expiresAt) <= now
  ) {
    membership.plan = 'free';
    membership.expiresAt = null;
    membership.boostsRemaining = 0;
    membership.lastBoostAt = startOfUtcMonth(now);
    changed = true;
  }

  if (!membership.lastBoostAt || new Date(membership.lastBoostAt) < startOfUtcMonth(now)) {
    membership.boostsRemaining = membership.plan === 'premium' ? 2 : membership.plan === 'gold' ? 1 : 0;
    membership.lastBoostAt = now;
    changed = true;
  }

  if (changed) {
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          'membership.plan': membership.plan,
          'membership.expiresAt': membership.expiresAt,
          'membership.boostsRemaining': membership.boostsRemaining,
          'membership.lastBoostAt': membership.lastBoostAt,
        },
      }
    );
  }

  return user;
}

export function messageLimitForPlan(plan) {
  const details = MEMBERSHIP_PLANS[plan] || MEMBERSHIP_PLANS.free;
  return details.messagesPerDay ?? null;
}

/**
 * Daily direct-message allowance. Free accounts have a daily cap; paid plans
 * (Gold and Premium) return `unlimited: true`.
 */
export async function getMessageAllowance(user, { now = new Date() } = {}) {
  await refreshMembership(user);
  const plan = user?.membership?.plan || 'free';
  const limit = messageLimitForPlan(plan);
  if (!limit) {
    return { plan, unlimited: true, limit: null, used: null, remaining: null, resetsAt: null };
  }
  const start = startOfLagosDay(now);
  const used = await Message.countDocuments({
    sender: user._id,
    createdAt: { $gte: start },
  });
  return {
    plan,
    unlimited: false,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    resetsAt: new Date(start.getTime() + DAY_MS),
  };
}

export async function assertCanSendMessage(user) {
  const allowance = await getMessageAllowance(user);
  if (!allowance.unlimited && allowance.remaining <= 0) {
    throw new AppError(
      `You have reached your daily message limit. Free accounts can send ${allowance.limit} messages per day. Upgrade to Gold or Premium for unlimited messaging.`,
      403,
      'MESSAGE_LIMIT',
      {
        limit: allowance.limit,
        used: allowance.used,
        remaining: 0,
        resetsAt: allowance.resetsAt,
      }
    );
  }
  return allowance;
}

export function allowanceAfterSend(allowance) {
  if (!allowance || allowance.unlimited) return allowance;
  const used = Math.min(allowance.limit, (allowance.used || 0) + 1);
  return { ...allowance, used, remaining: Math.max(0, allowance.limit - used) };
}

export async function consumeBoost(user) {
  await refreshMembership(user);
  const updated = await User.findOneAndUpdate(
    { _id: user._id, 'membership.boostsRemaining': { $gt: 0 } },
    { $inc: { 'membership.boostsRemaining': -1 } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(
      'You have no profile boosts available. Gold and Premium members receive boosts every month.',
      403,
      'BOOST_LIMIT'
    );
  }
  return updated;
}

export async function assignPlan(userId, plan, { months = 1, source = 'admin' } = {}) {
  if (!MEMBERSHIP_PLANS[plan]) {
    throw new AppError('Choose a valid membership plan.', 422, 'INVALID_PLAN');
  }
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  const details = MEMBERSHIP_PLANS[plan];
  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setMonth(expiresAt.getMonth() + months);

  user.membership.plan = plan;
  user.membership.since = now;
  user.membership.expiresAt = plan === 'free' ? null : expiresAt;
  user.membership.boostsRemaining = plan === 'premium' ? 2 : plan === 'gold' ? 1 : 0;
  await user.save();

  await Subscription.create({
    user: user._id,
    plan,
    status: 'active',
    priceNgn: details.priceNgn,
    interval: 'month',
    provider: 'none',
    features: details.features,
    startedAt: now,
    expiresAt: plan === 'free' ? null : expiresAt,
    providerReference: `${source}:${user._id}:${now.getTime()}`,
  });

  return user;
}

export async function getMembershipOverview(user) {
  await refreshMembership(user);
  const plan = user.membership?.plan || 'free';
  const [subscription, pendingInterest, messaging] = await Promise.all([
    Subscription.findOne({ user: user._id, status: 'active' }).sort({ createdAt: -1 }),
    Subscription.findOne({ user: user._id, status: 'pending' }).sort({ createdAt: -1 }),
    getMessageAllowance(user),
  ]);
  return {
    plan,
    details: MEMBERSHIP_PLANS[plan],
    membership: user.membership,
    messaging,
    subscription,
    pendingInterest,
    plans: Object.values(MEMBERSHIP_PLANS),
    paymentsEnabled: false,
  };
}
