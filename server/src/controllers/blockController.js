import Block from '../models/Block.js';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { emitToUser } from '../sockets/emitter.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { serializePublicProfile } from '../utils/serializers.js';

export const blockUser = asyncHandler(async (req, res) => {
  const blockedId = req.params.userId;
  if (String(blockedId) === String(req.user._id)) {
    throw new AppError('You cannot block yourself.', 422, 'SELF_BLOCK');
  }
  const target = await User.findOne({ _id: blockedId, role: { $ne: 'admin' } });
  if (!target) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  await Block.findOneAndUpdate(
    { blocker: req.user._id, blocked: target._id },
    { $set: { reason: String(req.body.reason || '').slice(0, 300) } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await Like.deleteMany({
    $or: [
      { from: req.user._id, to: target._id },
      { from: target._id, to: req.user._id },
    ],
  });

  const pairKey = Match.makePairKey(req.user._id, target._id);
  const match = await Match.findOne({ pairKey, status: 'active' });
  if (match) {
    match.status = 'unmatched';
    match.unmatchedAt = new Date();
    match.unmatchedBy = req.user._id;
    await match.save();
    await Conversation.updateOne(
      { match: match._id },
      { $set: { active: false } }
    );
    if (match.conversation) {
      emitToUser(target._id, 'relationship:removed', { conversationId: String(match.conversation) });
    }
  }

  res.status(201).json({
    success: true,
    message: 'This person is blocked. They can no longer find you or message you.',
  });
});

export const unblockUser = asyncHandler(async (req, res) => {
  const result = await Block.findOneAndDelete({ blocker: req.user._id, blocked: req.params.userId });
  if (!result) throw new AppError('This person is not in your blocked list.', 404, 'BLOCK_NOT_FOUND');
  res.json({ success: true, message: 'Unblocked. They can appear in your discovery again.' });
});

export const getBlockedUsers = asyncHandler(async (req, res) => {
  const blocks = await Block.find({ blocker: req.user._id }).sort({ createdAt: -1 });
  const userIds = blocks.map((block) => block.blocked);
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: userIds } }).select('_id lastActiveAt membership createdAt').lean(),
    Profile.find({ user: { $in: userIds } }),
  ]);
  const userMap = new Map(users.map((user) => [String(user._id), user]));
  const profileMap = new Map(profiles.map((profile) => [String(profile.user), profile]));

  const items = blocks
    .map((block) => {
      const user = userMap.get(String(block.blocked));
      const profile = profileMap.get(String(block.blocked));
      if (!user || !profile) return null;
      return {
        id: String(block._id),
        blockedAt: block.createdAt,
        reason: block.reason,
        profile: serializePublicProfile(profile, user, { viewerId: req.user._id }),
      };
    })
    .filter(Boolean);

  res.json({ success: true, data: { blocked: items, meta: { total: items.length } } });
});
