import Block from '../models/Block.js';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { calculateCompatibility } from '../services/compatibilityService.js';
import { consumeSuperLike } from '../services/membershipService.js';
import { createNotification, notifyMatchUsers } from '../services/notificationService.js';
import { emitToUser } from '../sockets/emitter.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { serializePublicProfile } from '../utils/serializers.js';

const VALID_ACTIONS = ['like', 'superlike', 'pass'];

async function loadTarget(viewerId, targetId) {
  if (String(viewerId) === String(targetId)) {
    throw new AppError('You cannot like or pass your own profile.', 422, 'SELF_ACTION');
  }
  const targetUser = await User.findOne({
    _id: targetId,
    status: 'active',
    onboardingComplete: true,
    role: { $ne: 'admin' },
  });
  if (!targetUser) throw new AppError('This profile is not available.', 404, 'USER_NOT_FOUND');
  const [targetProfile, blocked] = await Promise.all([
    Profile.findOne({ user: targetUser._id, moderationStatus: 'active' }),
    Block.findOne({
      $or: [
        { blocker: viewerId, blocked: targetUser._id },
        { blocker: targetUser._id, blocked: viewerId },
      ],
    }),
  ]);
  if (blocked) throw new AppError('This profile is not available.', 404, 'USER_NOT_FOUND');
  if (!targetProfile) throw new AppError('This profile is not available.', 404, 'USER_NOT_FOUND');
  return { targetUser, targetProfile };
}

async function findOrCreateMatchAndConversation(viewerUser, targetUser) {
  const pairKey = Match.makePairKey(viewerUser._id, targetUser._id);
  let match = await Match.findOne({ pairKey });
  let newMatch = false;

  if (!match) {
    try {
      match = await Match.create({
        users: [viewerUser._id, targetUser._id],
        pairKey,
        status: 'active',
        matchedAt: new Date(),
        seenBy: [],
      });
      newMatch = true;
    } catch (error) {
      if (error.code === 11000) {
        match = await Match.findOne({ pairKey });
      } else {
        throw error;
      }
    }
  } else if (match.status === 'unmatched') {
    match.status = 'active';
    match.unmatchedAt = null;
    match.unmatchedBy = null;
    match.matchedAt = new Date();
    await match.save();
    newMatch = true;
  }

  let conversation = match.conversation
    ? await Conversation.findById(match.conversation)
    : await Conversation.findOne({ match: match._id });

  if (!conversation) {
    try {
      conversation = await Conversation.create({
        match: match._id,
        participants: match.users,
        active: true,
        readState: [],
      });
      match.conversation = conversation._id;
      await match.save();
    } catch (error) {
      if (error.code === 11000) {
        conversation = await Conversation.findOne({ match: match._id });
      } else {
        throw error;
      }
    }
  } else if (!conversation.active) {
    conversation.active = true;
    await conversation.save();
  }

  return { match, conversation, newMatch };
}

export const createLike = asyncHandler(async (req, res) => {
  const type = req.body.type || 'like';
  if (!VALID_ACTIONS.includes(type)) {
    throw new AppError('Choose a valid action.', 422, 'INVALID_LIKE_TYPE');
  }
  const { targetUser, targetProfile } = await loadTarget(req.user._id, req.params.userId);
  const viewerProfile = req.user.profile ? await Profile.findById(req.user.profile) : null;

  const existing = await Like.findOne({ from: req.user._id, to: targetUser._id });
  const existingMatch = await Match.findOne({ pairKey: Match.makePairKey(req.user._id, targetUser._id) });

  if (existingMatch?.status === 'active' && type === 'pass') {
    throw new AppError('You already matched with this person. Unmatch first if you no longer want to connect.', 409, 'ALREADY_MATCHED');
  }

  let userAfterAction = req.user;
  const needsSuperLikeCharge = type === 'superlike' && existing?.type !== 'superlike';
  if (needsSuperLikeCharge) {
    userAfterAction = await consumeSuperLike(req.user);
  }

  let like;
  try {
    like = await Like.findOneAndUpdate(
      { from: req.user._id, to: targetUser._id },
      { $set: { type, viewedByRecipient: false } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (needsSuperLikeCharge) {
      await User.updateOne(
        { _id: req.user._id },
        { $inc: { 'membership.superLikesRemaining': 1 } }
      );
    }
    throw error;
  }

  if (type === 'pass') {
    return res.json({
      success: true,
      message: 'Profile passed.',
      data: {
        action: 'pass',
        match: false,
        superLikesRemaining: userAfterAction.membership?.superLikesRemaining,
      },
    });
  }

  await createNotification({
    recipient: targetUser._id,
    actor: req.user._id,
    type: type === 'superlike' ? 'superlike' : 'like',
    title:
      type === 'superlike'
        ? `${viewerProfile?.firstName || 'Someone'} sent you a Super Like`
        : 'Someone liked your profile',
    body:
      type === 'superlike'
        ? 'A standout connection is waiting in your likes.'
        : 'Open your likes to see who is interested in getting to know you.',
    link: '/likes',
  });

  const reciprocal = await Like.findOne({
    from: targetUser._id,
    to: req.user._id,
    type: { $in: ['like', 'superlike'] },
  });

  if (!reciprocal) {
    return res.status(200).json({
      success: true,
      message: type === 'superlike' ? 'Super Like sent.' : 'Like sent.',
      data: {
        action: type,
        match: false,
        superLikesRemaining: userAfterAction.membership?.superLikesRemaining,
      },
    });
  }

  const { match, conversation, newMatch } = await findOrCreateMatchAndConversation(req.user, targetUser);

  if (newMatch) {
    await notifyMatchUsers(req.user._id, targetUser._id, viewerProfile, targetProfile, conversation._id);
    emitToUser(req.user._id, 'match:new', {
      matchId: match._id,
      conversationId: conversation._id,
      profile: serializePublicProfile(targetProfile, targetUser, { viewerId: req.user._id }),
    });
    emitToUser(targetUser._id, 'match:new', {
      matchId: match._id,
      conversationId: conversation._id,
      profile: serializePublicProfile(viewerProfile, req.user, { viewerId: targetUser._id }),
    });
  }

  const compatibility = calculateCompatibility(req.user, viewerProfile, targetUser, targetProfile);

  res.status(200).json({
    success: true,
    message: newMatch ? 'It’s a match! Start a conversation when you’re ready.' : 'Like sent.',
    data: {
      action: type,
      match: true,
      newMatch,
      matchId: match._id,
      conversationId: conversation._id,
      profile: serializePublicProfile(targetProfile, targetUser, {
        viewerId: req.user._id,
        compatibility,
      }),
      superLikesRemaining: userAfterAction.membership?.superLikesRemaining,
    },
  });
});

export const getReceivedLikes = asyncHandler(async (req, res) => {
  const blocks = await Block.find({
    $or: [{ blocker: req.user._id }, { blocked: req.user._id }],
  })
    .select('blocker blocked')
    .lean();
  const blockedIds = blocks.flatMap((block) => [block.blocker, block.blocked]).filter(Boolean);

  const likes = await Like.find({
    to: req.user._id,
    type: { $in: ['like', 'superlike'] },
    from: { $nin: blockedIds },
  }).sort({ createdAt: -1 });

  const likedProfile = req.user.profile ? await Profile.findById(req.user.profile) : null;
  const fromIds = likes.map((like) => like.from);
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: fromIds }, status: 'active', role: { $ne: 'admin' } })
      .select('_id lastActiveAt membership createdAt')
      .lean(),
    Profile.find({ user: { $in: fromIds }, moderationStatus: 'active' }),
  ]);
  const userMap = new Map(users.map((user) => [String(user._id), user]));
  const profileMap = new Map(profiles.map((profile) => [String(profile.user), profile]));
  const viewerLikeMap = new Map(
    (await Like.find({ from: req.user._id, to: { $in: fromIds } }).select('to type').lean()).map((like) => [
      String(like.to),
      like.type,
    ])
  );

  const items = [];
  for (const like of likes) {
    const user = userMap.get(String(like.from));
    const profile = profileMap.get(String(like.from));
    if (!user || !profile) continue;
    if (!profile.photos?.some((photo) => photo.status === 'approved')) continue;
    const compatibility = likedProfile
      ? calculateCompatibility(req.user, likedProfile, user, profile)
      : null;
    items.push({
      id: String(like._id),
      type: like.type,
      likedAt: like.createdAt,
      isNew: !like.viewedByRecipient,
      viewerAction: viewerLikeMap.get(String(user._id)) || null,
      profile: serializePublicProfile(profile, user, {
        viewerId: req.user._id,
        compatibility,
      }),
    });
  }

  await Like.updateMany({ to: req.user._id, viewedByRecipient: false }, { $set: { viewedByRecipient: true } });

  res.json({
    success: true,
    data: {
      likes: items,
      meta: {
        total: items.length,
        newCount: items.filter((item) => item.isNew).length,
        superLikeCount: items.filter((item) => item.type === 'superlike').length,
        note: 'Only real, verified phone numbers can appear here. Never share financial details with a new connection.',
      },
    },
  });
});

export const getSentLikes = asyncHandler(async (req, res) => {
  const likes = await Like.find({ from: req.user._id, type: { $in: ['like', 'superlike'] } })
    .sort({ createdAt: -1 })
    .limit(100);
  const toIds = likes.map((like) => like.to);
  const [users, profiles, myProfile] = await Promise.all([
    User.find({ _id: { $in: toIds }, status: 'active' }).select('_id lastActiveAt membership createdAt').lean(),
    Profile.find({ user: { $in: toIds } }),
    req.user.profile ? Profile.findById(req.user.profile) : null,
  ]);
  const userMap = new Map(users.map((user) => [String(user._id), user]));
  const profileMap = new Map(profiles.map((profile) => [String(profile.user), profile]));

  const items = likes
    .map((like) => {
      const user = userMap.get(String(like.to));
      const profile = profileMap.get(String(like.to));
      if (!user || !profile) return null;
      return {
        id: String(like._id),
        type: like.type,
        likedAt: like.createdAt,
        profile: serializePublicProfile(profile, user, {
          viewerId: req.user._id,
          compatibility: myProfile ? calculateCompatibility(req.user, myProfile, user, profile) : null,
        }),
      };
    })
    .filter(Boolean);

  res.json({ success: true, data: { likes: items, meta: { total: items.length } } });
});

export const getLikeCounts = asyncHandler(async (req, res) => {
  // The Likes page lists every incoming like, including people you have already
  // matched with, so the badge intentionally counts matched likes too. Clients
  // that only want untouched likes can use `pending`.
  const [received, pending, matchCount] = await Promise.all([
    Like.countDocuments({ to: req.user._id, type: { $in: ['like', 'superlike'] } }),
    Like.countDocuments({
      to: req.user._id,
      type: { $in: ['like', 'superlike'] },
      viewedByRecipient: false,
    }),
    Match.countDocuments({ users: req.user._id, status: 'active' }),
  ]);
  res.json({
    success: true,
    data: {
      received,
      pending,
      matches: matchCount,
      superLikesRemaining: req.user.membership?.superLikesRemaining || 0,
    },
  });
});
