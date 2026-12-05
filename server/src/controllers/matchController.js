import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { calculateCompatibility } from '../services/compatibilityService.js';
import { asyncHandler, AppError } from '../utils/AppError.js';
import { serializePublicProfile } from '../utils/serializers.js';

export const getMatches = asyncHandler(async (req, res) => {
  const matches = await Match.find({ users: req.user._id, status: 'active' }).sort({ matchedAt: -1 });
  const myProfile = req.user.profile ? await Profile.findById(req.user.profile) : null;

  const items = (
    await Promise.all(
      matches.map(async (match) => {
        const otherId = match.users.find((id) => String(id) !== String(req.user._id));
        const [otherUser, otherProfile, conversation] = await Promise.all([
          User.findById(otherId).select('_id lastActiveAt membership createdAt').lean(),
          Profile.findOne({ user: otherId }),
          match.conversation ? Conversation.findById(match.conversation) : Conversation.findOne({ match: match._id }),
        ]);
        if (!otherUser || !otherProfile) return null;

        const unreadCount = conversation
          ? await Message.countDocuments({
              conversation: conversation._id,
              sender: { $ne: req.user._id },
              readBy: { $ne: req.user._id },
            })
          : 0;

        return {
          id: String(match._id),
          matchedAt: match.matchedAt,
          isNew: !match.seenBy.some((id) => String(id) === String(req.user._id)),
          conversationId: conversation ? String(conversation._id) : null,
          unreadCount,
          lastMessageAt: conversation?.lastMessage?.at || null,
          profile: serializePublicProfile(otherProfile, otherUser, {
            viewerId: req.user._id,
            compatibility: myProfile ? calculateCompatibility(req.user, myProfile, otherUser, otherProfile) : null,
          }),
        };
      })
    )
  ).filter(Boolean);

  await Match.updateMany({ users: req.user._id }, { $addToSet: { seenBy: req.user._id } });

  res.json({
    success: true,
    data: {
      matches: items,
      meta: {
        total: items.length,
        newMatches: items.filter((item) => item.isNew).length,
      },
    },
  });
});

export const unmatch = asyncHandler(async (req, res) => {
  const match = await Match.findOne({ _id: req.params.matchId, users: req.user._id, status: 'active' });
  if (!match) throw new AppError('Match not found.', 404, 'MATCH_NOT_FOUND');

  const otherId = match.users.find((id) => String(id) !== String(req.user._id));
  match.status = 'unmatched';
  match.unmatchedAt = new Date();
  match.unmatchedBy = req.user._id;
  await match.save();

  if (match.conversation) {
    await Conversation.updateOne({ _id: match.conversation }, { $set: { active: false } });
  }

  // Turn both likes into passes so the pair does not immediately re-enter
  // each other's discovery feeds.
  await Like.updateMany(
    { $or: [{ from: req.user._id, to: otherId }, { from: otherId, to: req.user._id }] },
    { $set: { type: 'pass' } }
  );

  res.json({ success: true, message: 'Match removed. You will no longer see each other in discovery.' });
});

export const getMatchCount = asyncHandler(async (req, res) => {
  const count = await Match.countDocuments({ users: req.user._id, status: 'active' });
  res.json({ success: true, data: { matches: count } });
});
