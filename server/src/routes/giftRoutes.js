import express from 'express';
import {
  getGiftCatalog,
  getGiftRecipients,
  getGiftTotals,
  getReceivedGifts,
  getSentGifts,
  sendUserGift,
} from '../controllers/giftController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { giftLimiter } from '../middleware/rateLimits.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);

router.get('/catalog', getGiftCatalog);
router.get('/recipients', getGiftRecipients);
router.get('/summary', getGiftTotals);
router.get('/sent', getSentGifts);
router.get('/received', getReceivedGifts);
router.post('/', giftLimiter, sendUserGift);

export default router;
