import express from 'express';
import {
  getConversation,
  getConversations,
  getMessages,
  getStreak,
  getUnreadCount,
  markConversationRead,
  sendImageMessage,
  sendMessage,
} from '../controllers/conversationController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { messageLimiter, uploadLimiter } from '../middleware/rateLimits.js';
import { uploadMessageImage } from '../middleware/upload.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.get('/', getConversations);
router.get('/unread-count', getUnreadCount);
router.get('/:conversationId', getConversation);
router.get('/:conversationId/streak', getStreak);
router.get('/:conversationId/messages', getMessages);
router.post('/:conversationId/messages', messageLimiter, sendMessage);
router.post('/:conversationId/images', uploadLimiter, messageLimiter, uploadMessageImage, sendImageMessage);
router.post('/:conversationId/read', markConversationRead);

export default router;
