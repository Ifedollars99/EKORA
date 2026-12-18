import Block from '../models/Block.js';
import Conversation from '../models/Conversation.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Profile from '../models/Profile.js';
import Streak from '../models/Streak.js';
import User from '../models/User.js';
import { calculateCompatibility } from '../services/compatibilityService.js';
import { processImage, removeUpload } from '../services/imageService.js';
import { allowanceAfterSend, assertCanSendMessage, getMessageAllowance } from '../services/membershipService.js';
import { createNotification } from '../services/notificationService.js';
import {
  getStreakSummary,
  recordStreakActivity,
  serializeCompactStreak,
} from '../services/streakService.js';
import { emitToConversation, emitToUser } from '../sockets/emitter.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { serializePublicProfile } from '../utils/serializers.js';

async function recordStreakSafely(payload) {
  try {
    return await recordStreakActivity(payload);
  } catch (error) {
    console.error('[streaks] failed to record conversation activity:', error.message);
    return null;
  }
}

function messagePayload(message) {
  const item = message.toObject ? message.toObject() : message;
  return {
    id: String(item._id),
    conversationId: String(item.conversation),
    sender: String(item.sender),
    type: item.type,
    text: item.text || '',
    image: item.image || null,
    readBy: (item.readBy || []).map(String),
    createdAt: item.createdAt,
    flagged: item.flagged,
  };
}

async function loadConversationContext(userId, conversationId) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  if (!conversation.includesUser(userId)) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }
  if (!conversation.active) {
    throw new AppError('This conversation is no longer available.', 403, 'CONVERSATION_INACTIVE');
  }
  const match = await Match.findById(conversation.match);
  if (!match || match.status !== 'active') {
    throw new AppError('This conversation is no longer available.', 403, 'CONVERSATION_INACTIVE');
  }
  const otherId = conversation.participants.find((participant) => String(participant) !== String(userId));
  const blocked = await Block.findOne({
    $or: [
      { blocker: userId, blocked: otherId },
      { blocker: otherId, blocked: userId },
    ],
  });
  if (blocked) throw new AppError('This conversation is no longer available.', 403, 'CONVERSATION_BLOCKED');

  const [otherUser, otherProfile, myProfile] = await Promise.all([
    User.findById(otherId).select('_id lastActiveAt membership createdAt profile'),
    Profile.findOne({ user: otherId }),
    Profile.findOne({ user: userId }),
  ]);
  if (!otherUser || !otherProfile) {
    throw new AppError('This conversation is no longer available.', 404, 'CONVERSATION_NOT_FOUND');
  }

  return { conversation, match, otherId, otherUser, otherProfile, myProfile };
}

async function conversationPreview(conversation, userId, streakState) {
  const otherId = conversation.participants.find((participant) => String(participant) !== String(userId));
  const [otherUser, otherProfile, unreadCount, myProfile, streak] = await Promise.all([
    User.findById(otherId).select('_id lastActiveAt membership createdAt').lean(),
    Profile.findOne({ user: otherId }),
    Message.countDocuments({
      conversation: conversation._id,
      sender: { $ne: userId },
      readBy: { $ne: userId },
    }),
    Profile.findOne({ user: userId }),
    streakState === undefined ? Streak.findOne({ conversation: conversation._id }).lean() : streakState,
  ]);
  if (!otherUser || !otherProfile) return null;
  const compatibility =
    myProfile && otherProfile ? calculateCompatibility({ _id: userId }, myProfile, otherUser, otherProfile) : null;

  return {
    id: String(conversation._id),
    matchId: String(conversation.match),
    profile: serializePublicProfile(otherProfile, otherUser, {
      viewerId: userId,
      compatibility,
    }),
    lastMessage: conversation.lastMessage?.at
      ? {
          text: conversation.lastMessage.text || '',
          type: conversation.lastMessage.type,
          senderId: conversation.lastMessage.sender ? String(conversation.lastMessage.sender) : null,
          at: conversation.lastMessage.at,
          isMine: String(conversation.lastMessage.sender) === String(userId),
        }
      : null,
    unreadCount,
    streak: serializeCompactStreak(streak),
    updatedAt: conversation.lastMessage?.at || conversation.createdAt,
    createdAt: conversation.createdAt,
  };
}

export const getConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({
    participants: req.user._id,
    active: true,
  }).sort({ updatedAt: -1 });

  const streaks = conversations.length
    ? await Streak.find({ conversation: { $in: conversations.map((conversation) => conversation._id) } }).lean()
    : [];
  const streakByConversation = new Map(streaks.map((streak) => [String(streak.conversation), streak]));

  const previews = (
    await Promise.all(
      conversations.map((conversation) =>
        conversationPreview(conversation, req.user._id, streakByConversation.get(String(conversation._id)) || null)
      )
    )
  ).filter(Boolean);

  const messaging = await getMessageAllowance(req.user);

  res.json({
    success: true,
    data: {
      conversations: previews,
      messaging,
      meta: {
        total: previews.length,
        unread: previews.reduce((total, item) => total + item.unreadCount, 0),
      },
    },
  });
});

export const getConversation = asyncHandler(async (req, res) => {
  const { conversation, otherUser, otherProfile, myProfile, otherId } = await loadConversationContext(
    req.user._id,
    req.params.conversationId
  );
  const [streakState, streak, messaging] = await Promise.all([
    Streak.findOne({ conversation: conversation._id }).lean(),
    getStreakSummary(conversation, req.user._id),
    getMessageAllowance(req.user),
  ]);
  const preview = await conversationPreview(conversation, req.user._id, streakState);
  const compatibility =
    myProfile && otherProfile ? calculateCompatibility(req.user, myProfile, otherUser, otherProfile) : null;

  res.json({
    success: true,
    data: {
      conversation: preview,
      streak,
      messaging,
      profile: serializePublicProfile(otherProfile, otherUser, {
        viewerId: req.user._id,
        compatibility,
      }),
      otherUserId: String(otherId),
    },
  });
});

export const getStreak = asyncHandler(async (req, res) => {
  const { conversation } = await loadConversationContext(req.user._id, req.params.conversationId);
  const streak = await getStreakSummary(conversation, req.user._id);
  res.json({ success: true, data: { streak } });
});

export const getMessages = asyncHandler(async (req, res) => {
  const { conversation, otherId } = await loadConversationContext(req.user._id, req.params.conversationId);
  const limit = Math.min(60, Math.max(10, Number(req.query.limit) || 35));
  const query = { conversation: conversation._id };

  if (req.query.before) {
    if (!/^[0-9a-fA-F]{24}$/.test(req.query.before)) {
      throw new AppError('Invalid message cursor.', 422, 'INVALID_CURSOR');
    }
    const cursorMessage = await Message.findById(req.query.before).select('createdAt');
    if (cursorMessage) query.createdAt = { $lt: cursorMessage.createdAt };
  }

  const messages = await Message.find(query).sort({ createdAt: -1 }).limit(limit + 1);
  const hasMore = messages.length > limit;
  const page = messages.slice(0, limit).reverse();

  const unreadMessages = await Message.find({
    conversation: conversation._id,
    sender: { $ne: req.user._id },
    readBy: { $ne: req.user._id },
  }).select('_id');
  if (unreadMessages.length) {
    const ids = unreadMessages.map((message) => message._id);
    await Message.updateMany({ _id: { $in: ids } }, { $addToSet: { readBy: req.user._id } });
    const at = new Date();
    const readState = conversation.readState.find((state) => String(state.user) === String(req.user._id));
    if (readState) readState.at = at;
    else conversation.readState.push({ user: req.user._id, at });
    await conversation.save();
    emitToUser(otherId, 'messages:read', {
      conversationId: String(conversation._id),
      readerId: String(req.user._id),
      messageIds: ids.map(String),
      at,
    });
  }

  res.json({
    success: true,
    data: {
      messages: page.map(messagePayload),
      meta: {
        hasMore,
        nextCursor: hasMore && page.length ? String(page[0]._id) : null,
      },
    },
  });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const { conversation, otherId, otherProfile } = await loadConversationContext(
    req.user._id,
    req.params.conversationId
  );
  const text = String(req.body.text || '').trim();
  if (!text) throw new AppError('Write a message before sending.', 422, 'EMPTY_MESSAGE');
  if (text.length > 2000) throw new AppError('Keep messages under 2,000 characters.', 422, 'MESSAGE_TOO_LONG');

  const allowance = await assertCanSendMessage(req.user);

  const message = await Message.create({
    conversation: conversation._id,
    sender: req.user._id,
    type: 'text',
    text,
    readBy: [req.user._id],
  });

  conversation.lastMessage = {
    text: text.slice(0, 160),
    sender: req.user._id,
    type: 'text',
    at: message.createdAt,
  };
  const readState = conversation.readState.find((state) => String(state.user) === String(req.user._id));
  if (readState) readState.at = message.createdAt;
  else conversation.readState.push({ user: req.user._id, at: message.createdAt });
  await conversation.save();

  const streak = await recordStreakSafely({
    conversation,
    user: req.user._id,
    kind: 'text',
    messageId: message._id,
    now: message.createdAt,
  });

  const payload = messagePayload(message);
  emitToConversation(conversation._id, 'message:new', payload);
  emitToUser(otherId, 'message:new', payload);
  emitToUser(otherId, 'conversation:updated', { conversationId: String(conversation._id) });

  if (otherProfile) {
    const myProfile = req.user.profile ? await Profile.findById(req.user.profile).select('firstName').lean() : null;
    await createNotification({
      recipient: otherId,
      actor: req.user._id,
      type: 'message',
      title: `New message from ${myProfile?.firstName || 'your match'}`,
      body: text.slice(0, 120),
      link: `/messages/${conversation._id}`,
    });
  }

  res.status(201).json({
    success: true,
    data: {
      message: payload,
      streak: streak?.summary || null,
      milestone: streak?.milestone || null,
      messaging: allowanceAfterSend(allowance),
    },
  });
});

export const sendImageMessage = asyncHandler(async (req, res) => {
  const { conversation, otherId } = await loadConversationContext(req.user._id, req.params.conversationId);
  if (!req.file) throw new AppError('Choose an image to send.', 422, 'IMAGE_REQUIRED');
  if (req.file.size > 8 * 1024 * 1024) throw new AppError('Images must be smaller than 8MB.', 422, 'IMAGE_TOO_LARGE');

  const allowance = await assertCanSendMessage(req.user);

  const image = await processImage(req.file.buffer, {
    folder: 'messages',
    maxWidth: 1600,
    maxHeight: 1600,
    minWidth: 80,
    minHeight: 80,
    fit: 'inside',
  });

  const challenge = ['1', 'true', 'yes', 'on'].includes(String(req.body.challenge || '').toLowerCase());

  let message;
  try {
    const caption = String(req.body.caption || '').trim().slice(0, 300);
    message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      type: 'image',
      text: caption,
      image,
      readBy: [req.user._id],
    });
    conversation.lastMessage = {
      text: caption || 'Photo',
      sender: req.user._id,
      type: 'image',
      at: message.createdAt,
    };
    await conversation.save();
  } catch (error) {
    await removeUpload(image.url);
    throw error;
  }

  const streak = await recordStreakSafely({
    conversation,
    user: req.user._id,
    kind: 'image',
    messageId: message._id,
    challenge,
    now: message.createdAt,
  });

  const payload = messagePayload(message);
  emitToConversation(conversation._id, 'message:new', payload);
  emitToUser(otherId, 'message:new', payload);
  emitToUser(otherId, 'conversation:updated', { conversationId: String(conversation._id) });

  await createNotification({
    recipient: otherId,
    actor: req.user._id,
    type: 'message',
    title: 'New photo message',
    body: 'Open your conversation to see the photo.',
    link: `/messages/${conversation._id}`,
  });

  res.status(201).json({
    success: true,
    data: {
      message: payload,
      streak: streak?.summary || null,
      milestone: streak?.milestone || null,
      messaging: allowanceAfterSend(allowance),
    },
  });
});

export const markConversationRead = asyncHandler(async (req, res) => {
  const { conversation, otherId } = await loadConversationContext(req.user._id, req.params.conversationId);
  const unread = await Message.find({
    conversation: conversation._id,
    sender: { $ne: req.user._id },
    readBy: { $ne: req.user._id },
  }).select('_id');
  if (unread.length) {
    await Message.updateMany(
      { _id: { $in: unread.map((message) => message._id) } },
      { $addToSet: { readBy: req.user._id } }
    );
  }
  const at = new Date();
  const readState = conversation.readState.find((state) => String(state.user) === String(req.user._id));
  if (readState) readState.at = at;
  else conversation.readState.push({ user: req.user._id, at });
  await conversation.save();

  const payload = {
    conversationId: String(conversation._id),
    readerId: String(req.user._id),
    messageIds: unread.map((message) => String(message._id)),
    at,
  };
  emitToUser(otherId, 'messages:read', payload);
  emitToConversation(conversation._id, 'messages:read', payload);

  res.json({ success: true, message: 'Conversation marked as read.', data: payload });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ participants: req.user._id, active: true }).select('_id');
  if (!conversations.length) return res.json({ success: true, data: { unread: 0 } });
  const unread = await Message.countDocuments({
    conversation: { $in: conversations.map((conversation) => conversation._id) },
    sender: { $ne: req.user._id },
    readBy: { $ne: req.user._id },
  });
  res.json({ success: true, data: { unread } });
});
