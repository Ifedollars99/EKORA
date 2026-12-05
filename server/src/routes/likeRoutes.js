import express from 'express';
import {
  createLike,
  getLikeCounts,
  getReceivedLikes,
  getSentLikes,
} from '../controllers/likeController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { likeLimiter } from '../middleware/rateLimits.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.get('/received', getReceivedLikes);
router.get('/sent', getSentLikes);
router.get('/counts', getLikeCounts);
router.post('/:userId', likeLimiter, createLike);

export default router;
