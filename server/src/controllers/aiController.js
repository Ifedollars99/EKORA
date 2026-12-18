import config from '../config/env.js';
import AiMessage from '../models/AiMessage.js';
import { aiIntro, aiPersona, generateReply } from '../services/aiService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const MAX_MESSAGE_LENGTH = 1000;

function messagePayload(message) {
  const item = message.toObject ? message.toObject() : message;
  return {
    id: String(item._id),
    role: item.role,
    content: item.content,
    mode: item.mode,
    createdAt: item.createdAt,
  };
}

async function recentHistory(userId, limit) {
  const messages = await AiMessage.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return messages.reverse();
}

export const getAiChat = asyncHandler(async (req, res) => {
  if (!config.ai.enabled) {
    throw new AppError('The AI companion is currently unavailable.', 503, 'AI_DISABLED');
  }

  const messages = await recentHistory(req.user._id, 60);
  res.json({
    success: true,
    data: {
      persona: aiPersona(),
      intro: messages.length ? null : aiIntro(),
      messages: messages.map(messagePayload),
    },
  });
});

export const sendAiMessage = asyncHandler(async (req, res) => {
  if (!config.ai.enabled) {
    throw new AppError('The AI companion is currently unavailable.', 503, 'AI_DISABLED');
  }

  const text = String(req.body?.message || '').trim();
  if (!text) {
    throw new AppError('Write a message for Spark first.', 422, 'MESSAGE_REQUIRED');
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    throw new AppError(`Keep it under ${MAX_MESSAGE_LENGTH} characters.`, 422, 'MESSAGE_TOO_LONG');
  }

  const history = await recentHistory(req.user._id, config.ai.maxHistory);
  const userMessage = await AiMessage.create({ user: req.user._id, role: 'user', content: text });

  let reply;
  try {
    reply = await generateReply({ history, text, user: req.user });
  } catch (error) {
    console.error('[ai] reply generation failed:', error.message);
    await AiMessage.deleteOne({ _id: userMessage._id });
    throw new AppError('Spark could not reply just now. Please try again.', 502, 'AI_REPLY_FAILED');
  }

  const aiMessage = await AiMessage.create({
    user: req.user._id,
    role: 'assistant',
    content: reply.content,
    mode: reply.mode,
  });

  res.status(201).json({
    success: true,
    data: {
      userMessage: messagePayload(userMessage),
      reply: messagePayload(aiMessage),
      persona: aiPersona(),
    },
  });
});

export const clearAiChat = asyncHandler(async (req, res) => {
  const result = await AiMessage.deleteMany({ user: req.user._id });
  res.json({
    success: true,
    message: 'Conversation cleared.',
    data: { deleted: result.deletedCount || 0, intro: aiIntro(), persona: aiPersona() },
  });
});
