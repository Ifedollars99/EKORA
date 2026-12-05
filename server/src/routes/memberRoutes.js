import express from 'express';
import { getProfileByUserId } from '../controllers/profileController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.get('/:userId', getProfileByUserId);

export default router;
