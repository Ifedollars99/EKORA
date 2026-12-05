import Subscription from '../models/Subscription.js';
import { createNotification } from '../services/notificationService.js';
import { getMembershipOverview } from '../services/membershipService.js';
import { asyncHandler, AppError } from '../utils/AppError.js';
import { MEMBERSHIP_PLANS } from '../utils/constants.js';

export const getMyMembership = asyncHandler(async (req, res) => {
  const overview = await getMembershipOverview(req.user);
  res.json({ success: true, data: overview });
});

export const getPlans = asyncHandler(async (_req, res) => {
  const plans = Object.values(MEMBERSHIP_PLANS).map(({ key, name, priceNgn, interval, tagline, features, superLikesPerDay }) => ({
    key,
    name,
    priceNgn,
    interval,
    tagline,
    features,
    superLikesPerDay,
  }));
  res.json({
    success: true,
    data: {
      plans,
      currency: 'NGN',
      paymentsEnabled: false,
      note: 'MMK membership payments will launch securely through Paystack. No payment is collected today.',
    },
  });
});

export const registerInterest = asyncHandler(async (req, res) => {
  const plan = String(req.body.plan || '').toLowerCase();
  if (!['gold', 'premium'].includes(plan)) {
    throw new AppError('Choose Gold or Premium.', 422, 'INVALID_PLAN');
  }
  const existingActive = await Subscription.findOne({ user: req.user._id, plan, status: { $in: ['active', 'pending'] } });
  if (existingActive) {
    return res.json({
      success: true,
      message:
        existingActive.status === 'active'
          ? 'This membership is already active on your account.'
          : 'You are already on the launch list for this membership.',
      data: { subscription: existingActive },
    });
  }
  const details = MEMBERSHIP_PLANS[plan];
  const subscription = await Subscription.create({
    user: req.user._id,
    plan,
    status: 'pending',
    priceNgn: details.priceNgn,
    interval: 'month',
    provider: 'none',
    features: details.features,
  });

  await createNotification({
    recipient: req.user._id,
    type: 'system',
    title: `${details.name} launch list`,
    body: 'You are on the list. We will let you know as soon as secure Paystack payments open.',
    link: '/membership',
  });

  res.status(201).json({
    success: true,
    message: `You’re on the ${details.name} launch list. We’ll notify you when membership payments open.`,
    data: { subscription },
  });
});

export const startCheckout = asyncHandler(async (_req, _res) => {
  throw new AppError(
    'Membership payments are not live yet. Join the launch list and we will let you know when Paystack payments open.',
    503,
    'PAYMENTS_NOT_CONFIGURED'
  );
});
