import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Profile from '../models/Profile.js';
import Report from '../models/Report.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import { removeUpload } from '../services/imageService.js';
import { assignPlan } from '../services/membershipService.js';
import { createNotification } from '../services/notificationService.js';
import { getOnlineCount } from '../sockets/presence.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { PLAN_KEYS, REPORT_REASON_VALUES } from '../utils/constants.js';
import { serializePublicProfile } from '../utils/serializers.js';

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const adminUserSummary = (user) => ({
  id: String(user._id),
  phone: user.phone,
  role: user.role,
  status: user.status,
  statusReason: user.statusReason,
  suspendedUntil: user.suspendedUntil,
  onboardingComplete: user.onboardingComplete,
  membership: user.membership,
  createdAt: user.createdAt,
  lastActiveAt: user.lastActiveAt,
  lastLoginAt: user.lastLoginAt,
});

function pageParams(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

async function findUsersForSearch(search) {
  if (!search) return null;
  const pattern = new RegExp(escapeRegex(search.trim()), 'i');
  const profiles = await Profile.find({
    $or: [{ firstName: pattern }, { lastName: pattern }, { city: pattern }, { occupation: pattern }],
  })
    .select('user')
    .limit(400)
    .lean();
  return {
    $or: [{ phone: pattern }, { _id: { $in: profiles.map((profile) => profile.user) } }],
  };
}

async function applyUserStatus({ target, status, reason = '', durationDays = 7, adminId }) {
  if (!['active', 'suspended', 'banned'].includes(status)) {
    throw new AppError('Choose a valid account status.', 422, 'INVALID_STATUS');
  }
  if (target.role === 'admin') throw new AppError('Administrator accounts cannot be moderated here.', 403, 'ADMIN_PROTECTED');
  if (String(target._id) === String(adminId)) throw new AppError('You cannot action your own account.', 422, 'SELF_ACTION');

  target.status = status;
  target.statusReason = status === 'active' ? null : String(reason || 'Community guidelines violation').slice(0, 500);
  target.suspendedUntil =
    status === 'suspended' ? new Date(Date.now() + Math.max(1, Math.min(365, Number(durationDays) || 7)) * 86400000) : null;
  if (status !== 'active') target.tokenVersion = (target.tokenVersion || 0) + 1;
  await target.save();

  if (target.profile) {
    await Profile.updateOne(
      { _id: target.profile },
      { $set: { moderationStatus: status === 'active' ? 'active' : 'hidden' } }
    );
  }

  await createNotification({
    recipient: target._id,
    type: 'moderation',
    title:
      status === 'banned'
        ? 'Your account has been banned'
        : status === 'suspended'
          ? 'Your account has been suspended'
          : 'Your account has been restored',
    body:
      status === 'active'
        ? 'Your MMK account has been restored. Please continue to follow our community guidelines.'
        : target.statusReason,
    link: '/guidelines',
  });

  return target;
}

export const getDashboardStats = asyncHandler(async (_req, res) => {
  const now = new Date();
  const start14 = new Date(now);
  start14.setUTCDate(start14.getUTCDate() - 13);
  start14.setUTCHours(0, 0, 0, 0);
  const last24 = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const last7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    bannedUsers,
    newToday,
    newThisWeek,
    activeToday,
    totalMatches,
    totalMessages,
    messagesToday,
    pendingReports,
    totalReports,
    pendingPhotos,
    likesToday,
    totalConversations,
  ] = await Promise.all([
    User.countDocuments({ status: { $ne: 'deleted' }, role: { $ne: 'admin' } }),
    User.countDocuments({ status: 'active', role: { $ne: 'admin' } }),
    User.countDocuments({ status: 'suspended', role: { $ne: 'admin' } }),
    User.countDocuments({ status: 'banned', role: { $ne: 'admin' } }),
    User.countDocuments({
      createdAt: { $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) },
      role: { $ne: 'admin' },
    }),
    User.countDocuments({ createdAt: { $gte: last7 }, role: { $ne: 'admin' } }),
    User.countDocuments({ lastActiveAt: { $gte: last24 }, role: { $ne: 'admin' } }),
    Match.countDocuments({ status: 'active' }),
    Message.countDocuments({}),
    Message.countDocuments({ createdAt: { $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) } }),
    Report.countDocuments({ status: 'pending' }),
    Report.countDocuments({}),
    Profile.countDocuments({ 'photos.status': 'pending' }),
    Like.countDocuments({ type: { $in: ['like', 'superlike'] }, createdAt: { $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) } }),
    Conversation.countDocuments({ active: true }),
  ]);

  const registrationAgg = await User.aggregate([
    { $match: { createdAt: { $gte: start14 }, role: { $ne: 'admin' } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Africa/Lagos' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const registrationMap = new Map(registrationAgg.map((row) => [row._id, row.count]));
  const dailyRegistrations = Array.from({ length: 14 }, (_value, index) => {
    const date = new Date(start14);
    date.setUTCDate(date.getUTCDate() + index);
    const label = date.toISOString().slice(0, 10);
    return { date: label, count: registrationMap.get(label) || 0 };
  });

  const [genderDistribution, stateDistribution, planDistribution, reportReasons] = await Promise.all([
    Profile.aggregate([{ $group: { _id: '$gender', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Profile.aggregate([
      { $group: { _id: '$state', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    User.aggregate([
      { $match: { role: { $ne: 'admin' } } },
      { $group: { _id: '$membership.plan', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Report.aggregate([{ $group: { _id: '$reason', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
  ]);

  res.json({
    success: true,
    data: {
      totals: {
        users: totalUsers,
        activeUsers,
        suspendedUsers,
        bannedUsers,
        newToday,
        newThisWeek,
        activeToday,
        onlineNow: getOnlineCount(),
        matches: totalMatches,
        conversations: totalConversations,
        messages: totalMessages,
        messagesToday,
        likesToday,
        pendingReports,
        totalReports,
        pendingPhotos,
      },
      dailyRegistrations,
      genderDistribution: genderDistribution.map((row) => ({ key: row._id, count: row.count })),
      stateDistribution: stateDistribution.map((row) => ({ key: row._id, count: row.count })),
      planDistribution: planDistribution.map((row) => ({ key: row._id || 'free', count: row.count })),
      reportReasons: reportReasons.map((row) => ({ key: row._id, count: row.count })),
    },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (req.query.status && ['active', 'suspended', 'banned', 'deleted'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.plan && PLAN_KEYS.includes(req.query.plan)) {
    filter['membership.plan'] = req.query.plan;
  }
  if (req.query.role && ['user', 'admin'].includes(req.query.role)) {
    filter.role = req.query.role;
  }
  const searchFilter = await findUsersForSearch(req.query.search);
  if (searchFilter) {
    filter.$and = [searchFilter];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);
  const [profiles, reportCounts] = await Promise.all([
    Profile.find({ user: { $in: users.map((user) => user._id) } }),
    Report.aggregate([
      { $match: { targetUser: { $in: users.map((user) => user._id) } } },
      { $group: { _id: '$targetUser', count: { $sum: 1 }, pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } },
    ]),
  ]);
  const profileMap = new Map(profiles.map((profile) => [String(profile.user), profile]));
  const reportMap = new Map(reportCounts.map((row) => [String(row._id), row]));

  res.json({
    success: true,
    data: {
      users: users.map((user) => {
        const profile = profileMap.get(String(user._id));
        return {
          ...adminUserSummary(user),
          profile: profile
            ? serializePublicProfile(profile, user, { owner: true, viewerId: req.user._id })
            : null,
          reports: {
            total: reportMap.get(String(user._id))?.count || 0,
            pending: reportMap.get(String(user._id))?.pending || 0,
          },
        };
      }),
      meta: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
    },
  });
});

export const getUserDetail = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  const user = await User.findById(req.params.userId).select('+tokenVersion');
  if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  const [profile, reports, matches, messages, subscriptions] = await Promise.all([
    Profile.findOne({ user: user._id }),
    Report.find({ $or: [{ targetUser: user._id }, { reporter: user._id }] })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate({ path: 'reporter', select: 'profile', populate: { path: 'profile', select: 'firstName lastName' } }),
    Match.countDocuments({ users: user._id, status: 'active' }),
    Message.countDocuments({ sender: user._id }),
    Subscription.find({ user: user._id }).sort({ createdAt: -1 }).limit(10),
  ]);

  res.json({
    success: true,
    data: {
      user: adminUserSummary(user),
      profile: profile ? serializePublicProfile(profile, user, { owner: true, viewerId: req.user._id }) : null,
      reports: reports.map((report) => ({
        id: String(report._id),
        targetType: report.targetType,
        reason: report.reason,
        status: report.status,
        details: report.details,
        adminNote: report.adminNote,
        createdAt: report.createdAt,
        reporterFirstName: report.reporter?.profile?.firstName || 'Member',
      })),
      counts: { reports: reports.length, matches, messages },
      subscriptions,
    },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  const target = await User.findById(req.params.userId).select('+tokenVersion');
  if (!target) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  await applyUserStatus({
    target,
    status: req.body.status,
    reason: req.body.reason,
    durationDays: req.body.durationDays,
    adminId: req.user._id,
  });

  res.json({
    success: true,
    message: `Account status updated to ${req.body.status}.`,
    data: { user: adminUserSummary(target) },
  });
});

export const updateVerification = asyncHandler(async (req, res) => {
  const status = req.body.status;
  if (!['unverified', 'pending', 'verified'].includes(status)) {
    throw new AppError('Choose a valid verification status.', 422, 'INVALID_VERIFICATION');
  }
  const profile = await Profile.findOne({ user: req.params.userId });
  if (!profile) throw new AppError('Profile not found.', 404, 'PROFILE_NOT_FOUND');
  profile.verification = {
    status,
    reviewedAt: new Date(),
    reviewedBy: req.user._id,
  };
  await profile.save();

  await createNotification({
    recipient: profile.user,
    type: 'verification',
    title: status === 'verified' ? 'Your profile is verified' : 'Verification status updated',
    body:
      status === 'verified'
        ? 'The verified badge is now visible on your profile. Thank you for helping MMK stay trustworthy.'
        : `Your verification status is now ${status}. Contact support if you have questions.`,
    link: '/profile',
  });

  res.json({ success: true, message: `Verification status updated to ${status}.`, data: { verification: profile.verification } });
});

export const updateUserPlan = asyncHandler(async (req, res) => {
  const { plan } = req.body;
  if (!PLAN_KEYS.includes(plan)) throw new AppError('Choose a valid plan.', 422, 'INVALID_PLAN');
  const months = Math.max(1, Math.min(12, Number(req.body.months) || 1));
  const user = await assignPlan(req.params.userId, plan, { months, source: 'admin' });
  await createNotification({
    recipient: user._id,
    type: 'system',
    title: plan === 'free' ? 'Membership updated' : `You’re now on ${plan === 'gold' ? 'MMK Gold' : 'MMK Premium'}`,
    body:
      plan === 'free'
        ? 'Your membership has returned to MMK Free.'
        : 'Your new membership benefits are active now. Enjoy a more intentional MMK experience.',
    link: '/membership',
  });
  res.json({ success: true, message: 'Membership updated.', data: { membership: user.membership } });
});

export const listReports = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (req.query.status && ['pending', 'reviewing', 'resolved', 'dismissed'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.reason && REPORT_REASON_VALUES.includes(req.query.reason)) {
    filter.reason = req.query.reason;
  }
  const [total, reports] = await Promise.all([
    Report.countDocuments(filter),
    Report.find(filter)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: 'reporter', select: 'phone profile', populate: { path: 'profile', select: 'firstName lastName' } })
      .populate({ path: 'targetUser', select: 'phone status profile', populate: { path: 'profile', select: 'firstName lastName photos' } })
      .populate('targetMessage')
      .populate('reviewedBy', 'profile'),
  ]);

  res.json({
    success: true,
    data: {
      reports: reports.map((report) => ({
        id: String(report._id),
        targetType: report.targetType,
        reason: report.reason,
        details: report.details,
        status: report.status,
        adminNote: report.adminNote,
        actionTaken: report.actionTaken,
        createdAt: report.createdAt,
        reviewedAt: report.reviewedAt,
        reporter: report.reporter
          ? {
              id: String(report.reporter._id),
              phone: report.reporter.phone,
              firstName: report.reporter.profile?.firstName || 'Member',
              lastName: report.reporter.profile?.lastName || '',
            }
          : null,
        target: report.targetUser
          ? {
              id: String(report.targetUser._id),
              phone: report.targetUser.phone,
              status: report.targetUser.status,
              firstName: report.targetUser.profile?.firstName || 'Member',
              lastName: report.targetUser.profile?.lastName || '',
              photo: report.targetUser.profile?.photos?.find((photo) => photo.isPrimary)?.url || report.targetUser.profile?.photos?.[0]?.url,
            }
          : null,
        message: report.targetMessage
          ? {
              id: String(report.targetMessage._id),
              text: report.targetMessage.text,
              type: report.targetMessage.type,
              image: report.targetMessage.image,
              createdAt: report.targetMessage.createdAt,
            }
          : null,
      })),
      meta: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
    },
  });
});

export const updateReport = asyncHandler(async (req, res) => {
  const report = await Report.findById(req.params.reportId);
  if (!report) throw new AppError('Report not found.', 404, 'REPORT_NOT_FOUND');
  const status = req.body.status;
  if (!['pending', 'reviewing', 'resolved', 'dismissed'].includes(status)) {
    throw new AppError('Choose a valid report status.', 422, 'INVALID_STATUS');
  }
  const targetAction = req.body.targetAction;
  let actionTaken = String(req.body.actionTaken || '').slice(0, 120);

  if (targetAction && ['suspend', 'ban'].includes(targetAction)) {
    const target = await User.findById(report.targetUser).select('+tokenVersion');
    if (target) {
      await applyUserStatus({
        target,
        status: targetAction === 'ban' ? 'banned' : 'suspended',
        reason: req.body.targetReason || `Action taken following a ${report.reason} report`,
        durationDays: req.body.durationDays || 7,
        adminId: req.user._id,
      });
      actionTaken = targetAction === 'ban' ? 'Account banned' : 'Account suspended';
    }
  }

  report.status = status;
  report.adminNote = String(req.body.adminNote || '').slice(0, 1200);
  report.actionTaken = actionTaken;
  report.reviewedBy = req.user._id;
  report.reviewedAt = new Date();
  await report.save();

  if (status === 'resolved' || status === 'dismissed') {
    await createNotification({
      recipient: report.reporter,
      type: 'system',
      title: 'Your report has been reviewed',
      body:
        status === 'resolved'
          ? 'Thank you. Our safety team has taken action on the report you submitted.'
          : 'Our safety team reviewed your report. No further action was needed at this time.',
      link: '/guidelines',
    });
  }

  res.json({ success: true, message: 'Report updated.', data: { report } });
});

export const listPhotos = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
  const flat = await Profile.aggregate([
    { $unwind: '$photos' },
    { $match: { 'photos.status': status } },
    { $sort: { 'photos.uploadedAt': -1 } },
    {
      $facet: {
        total: [{ $count: 'count' }],
        items: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: 'users',
              localField: 'user',
              foreignField: '_id',
              as: 'userDoc',
            },
          },
          { $unwind: '$userDoc' },
          {
            $project: {
              _id: 0,
              userId: '$user',
              phone: '$userDoc.phone',
              userStatus: '$userDoc.status',
              firstName: '$firstName',
              lastName: '$lastName',
              photo: '$photos',
            },
          },
        ],
      },
    },
  ]);

  const result = flat[0] || { total: [], items: [] };
  res.json({
    success: true,
    data: {
      photos: result.items.map((item) => ({
        ...item,
        userId: String(item.userId),
        photo: { ...item.photo, id: String(item.photo._id) },
      })),
      meta: {
        total: result.total[0]?.count || 0,
        page,
        limit,
        pages: Math.ceil((result.total[0]?.count || 0) / limit) || 1,
        status,
      },
    },
  });
});

export const reviewPhoto = asyncHandler(async (req, res) => {
  const { userId, photoId } = req.params;
  const status = req.body.status;
  if (!['approved', 'rejected'].includes(status)) {
    throw new AppError('Choose approve or reject.', 422, 'INVALID_PHOTO_STATUS');
  }
  const profile = await Profile.findOne({ user: userId });
  if (!profile) throw new AppError('Profile not found.', 404, 'PROFILE_NOT_FOUND');
  const photo = profile.photos.id(photoId);
  if (!photo) throw new AppError('Photo not found.', 404, 'PHOTO_NOT_FOUND');

  if (status === 'approved') {
    photo.status = 'approved';
    if (!profile.photos.some((item) => item.isPrimary && item.status === 'approved')) {
      profile.photos.forEach((item) => {
        item.isPrimary = false;
      });
      photo.isPrimary = true;
    }
    await profile.save();
    await createNotification({
      recipient: profile.user,
      type: 'verification',
      title: 'Your photo was approved',
      body: 'Your profile photograph is now visible to the MMK community.',
      link: '/profile',
    });
  } else {
    const url = photo.url;
    const wasPrimary = photo.isPrimary;
    photo.deleteOne();
    if (wasPrimary && profile.photos.length) {
      const fallback = profile.photos.find((item) => item.status === 'approved') || profile.photos[0];
      if (fallback) fallback.isPrimary = true;
    }
    await profile.save();
    await removeUpload(url);
    await createNotification({
      recipient: profile.user,
      type: 'moderation',
      title: 'A photo was not approved',
      body: 'One of your photos did not meet our community guidelines and has been removed. You can upload another.',
      link: '/profile',
    });
  }

  res.json({ success: true, message: status === 'approved' ? 'Photo approved.' : 'Photo rejected and removed.' });
});

export const listPhotoQueueCount = asyncHandler(async (_req, res) => {
  const count = await Profile.countDocuments({ 'photos.status': 'pending' });
  res.json({ success: true, data: { pending: count } });
});
