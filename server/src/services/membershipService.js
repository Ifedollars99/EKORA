import User from '../models/User.js';
import Subscription from '../models/Subscription.js';
import { AppError } from '../utils/AppError.js';
import { MEMBERSHIP_PLANS } from '../utils/constants.js';

const startOfUtcDay = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
const startOfUtcMonth = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));

/**
 * Resets daily Super Like allowances and monthly boosts, and downgrades
 * lapsed memberships. Called before premium actions and when auth profile loads.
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

  const plan = MEMBERSHIP_PLANS[membership.plan] || MEMBERSHIP_PLANS.free;
  if (!membership.lastAllowanceAt || new Date(membership.lastAllowanceAt) < startOfUtcDay(now)) {
    membership.superLikesRemaining = plan.superLikesPerDay;
    membership.lastAllowanceAt = now;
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
          'membership.superLikesRemaining': membership.superLikesRemaining,
          'membership.boostsRemaining': membership.boostsRemaining,
          'membership.lastAllowanceAt': membership.lastAllowanceAt,
          'membership.lastBoostAt': membership.lastBoostAt,
        },
      }
    );
  }

  return user;
}

export async function consumeSuperLike(user) {
  await refreshMembership(user);
  const updated = await User.findOneAndUpdate(
    { _id: user._id, 'membership.superLikesRemaining': { $gt: 0 } },
    { $inc: { 'membership.superLikesRemaining': -1 } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(
      'You have used all your Super Likes for today. They refresh tomorrow.',
      403,
      'SUPER_LIKE_LIMIT'
    );
  }
  return updated;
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
  user.membership.superLikesRemaining = details.superLikesPerDay;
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
  const [subscription, pendingInterest] = await Promise.all([
    Subscription.findOne({ user: user._id, status: 'active' }).sort({ createdAt: -1 }),
    Subscription.findOne({ user: user._id, status: 'pending' }).sort({ createdAt: -1 }),
  ]);
  return {
    plan,
    details: MEMBERSHIP_PLANS[plan],
    membership: user.membership,
    subscription,
    pendingInterest,
    plans: Object.values(MEMBERSHIP_PLANS),
    paymentsEnabled: false,
  };
}
