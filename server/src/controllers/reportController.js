import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Profile from '../models/Profile.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import { createNotification } from '../services/notificationService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { REPORT_REASON_VALUES } from '../utils/constants.js';

export const createReport = asyncHandler(async (req, res) => {
  const { targetUser: targetUserId, reason } = req.body;
  const targetType = req.body.targetType || 'user';
  const targetMessageId = req.body.targetMessageId;
  const photoId = req.body.photoId;

  if (!['user', 'message', 'photo'].includes(targetType)) {
    throw new AppError('Choose a valid report type.', 422, 'INVALID_REPORT_TYPE');
  }
  if (!REPORT_REASON_VALUES.includes(reason)) {
    throw new AppError('Choose a valid reason for your report.', 422, 'INVALID_REPORT_REASON');
  }
  if (String(targetUserId) === String(req.user._id)) {
    throw new AppError('You cannot report yourself.', 422, 'SELF_REPORT');
  }

  const targetUser = await User.findOne({ _id: targetUserId, role: { $ne: 'admin' }, status: { $ne: 'deleted' } });
  if (!targetUser) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  let message = null;
  if (targetType === 'message') {
    message = await Message.findById(targetMessageId);
    if (!message) throw new AppError('Message not found.', 404, 'MESSAGE_NOT_FOUND');
    if (String(message.sender) !== String(targetUser._id)) {
      throw new AppError('That message does not belong to this member.', 422, 'MESSAGE_MISMATCH');
    }
    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: req.user._id,
    });
    if (!conversation) throw new AppError('Message not found.', 404, 'MESSAGE_NOT_FOUND');
    message.flagged = true;
    await message.save();
  }

  let photo = null;
  if (targetType === 'photo') {
    const targetProfile = await Profile.findOne({ user: targetUser._id });
    photo = targetProfile?.photos.id(photoId);
    if (!photo) throw new AppError('Photo not found.', 404, 'PHOTO_NOT_FOUND');
  }

  const recentDuplicate = await Report.findOne({
    reporter: req.user._id,
    targetUser: targetUser._id,
    reason,
    status: { $in: ['pending', 'reviewing'] },
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  });
  if (recentDuplicate) {
    throw new AppError(
      'You already reported this member for the same reason. Our safety team is reviewing it.',
      409,
      'REPORT_EXISTS'
    );
  }

  const report = await Report.create({
    reporter: req.user._id,
    targetType,
    targetUser: targetUser._id,
    targetMessage: message?._id || null,
    photoId: photo?._id || null,
    reason,
    details: String(req.body.details || '').trim().slice(0, 1200),
    status: 'pending',
  });

  await createNotification({
    recipient: req.user._id,
    type: 'system',
    title: 'Report received',
    body: 'Thank you for helping keep EKORA safe. Our safety team will review this report confidentially.',
    link: '/guidelines',
  });

  res.status(201).json({
    success: true,
    message: 'Report submitted. Our safety team will review it confidentially.',
    data: { reportId: String(report._id), status: report.status },
  });
});

export const getMyReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ reporter: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'targetUser', select: 'profile', populate: { path: 'profile', select: 'firstName lastName' } });
  res.json({
    success: true,
    data: {
      reports: reports.map((report) => ({
        id: String(report._id),
        targetType: report.targetType,
        reason: report.reason,
        status: report.status,
        details: report.details,
        createdAt: report.createdAt,
        reviewedAt: report.reviewedAt,
        targetFirstName: report.targetUser?.profile?.firstName || 'Member',
      })),
    },
  });
});
