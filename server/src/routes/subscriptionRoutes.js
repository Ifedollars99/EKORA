import express from 'express';
import {
  getMyMembership,
  getPlans,
  registerInterest,
  startCheckout,
} from '../controllers/subscriptionController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.get('/plans', getPlans);
router.get('/me', getMyMembership);
router.post('/interest', registerInterest);
router.post('/checkout', startCheckout);

export default router;
