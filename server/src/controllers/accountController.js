import Block from '../models/Block.js';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Profile from '../models/Profile.js';
import Report from '../models/Report.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import { removeUploads } from '../services/imageService.js';
import { createNotification } from '../services/notificationService.js';
import { asyncHandler, AppError } from '../utils/AppError.js';

export const deleteAccount = asyncHandler(async (req, res) => {
  if (String(req.body.confirmation || '').toUpperCase() !== 'DELETE') {
    throw new AppError('Type DELETE to confirm permanent account deletion.', 422, 'CONFIRMATION_REQUIRED');
  }

  const user = req.user;
  const profile = user.profile ? await Profile.findById(user.profile) : null;
  const matches = await Match.find({ users: user._id, status: 'active' });
  const conversations = await Conversation.find({ participants: user._id });
  const otherUserIds = [
    ...new Set(
      matches
        .flatMap((match) => match.users)
        .filter((id) => String(id) !== String(user._id))
        .map(String)
    ),
  ];

  await removeUploads((profile?.photos || []).map((photo) => photo.url));

  await Promise.all([
    Message.deleteMany({ conversation: { $in: conversations.map((conversation) => conversation._id) } }),
    Conversation.deleteMany({ participants: user._id }),
    Match.deleteMany({ users: user._id }),
    Like.deleteMany({ $or: [{ from: user._id }, { to: user._id }] }),
    Block.deleteMany({ $or: [{ blocker: user._id }, { blocked: user._id }] }),
    Report.deleteMany({ $or: [{ reporter: user._id }, { targetUser: user._id }] }),
    Notification.deleteMany({ $or: [{ recipient: user._id }, { actor: user._id }] }),
    Subscription.deleteMany({ user: user._id }),
  ]);

  if (profile) {
    await Profile.deleteOne({ _id: profile._id });
  }

  await User.deleteOne({ _id: user._id });

  await Promise.all(
    otherUserIds.map((otherId) =>
      createNotification({
        recipient: otherId,
        type: 'system',
        title: 'A connection has left MMK',
        body: 'One of your matches is no longer available on the platform.',
        link: '/messages',
      })
    )
  );

  res.json({ success: true, message: 'Your MMK account and personal data have been permanently deleted.' });
});
