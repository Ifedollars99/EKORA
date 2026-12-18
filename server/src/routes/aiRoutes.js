import express from 'express';
import { clearAiChat, getAiChat, sendAiMessage } from '../controllers/aiController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimits.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);

router.get('/chat', getAiChat);
router.post('/chat', aiLimiter, sendAiMessage);
router.delete('/chat', clearAiChat);

export default router;
