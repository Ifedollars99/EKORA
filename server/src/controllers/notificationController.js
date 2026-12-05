import Notification from '../models/Notification.js';
import { asyncHandler, AppError } from '../utils/AppError.js';
import { serializeNotification } from '../utils/serializers.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const notifications = await Notification.find({ recipient: req.user._id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate({
      path: 'actor',
      select: 'profile',
      populate: { path: 'profile', select: 'firstName' },
    });
  const unread = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
  res.json({
    success: true,
    data: {
      notifications: notifications.map(serializeNotification),
      meta: { unread },
    },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.notificationId, recipient: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  res.json({ success: true, data: { notification: serializeNotification(notification) } });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ success: true, message: 'All notifications marked as read.' });
});

export const getUnreadNotificationCount = asyncHandler(async (req, res) => {
  const unread = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
  res.json({ success: true, data: { unread } });
});
