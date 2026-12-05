import express from 'express';
import { getMatchCount, getMatches, unmatch } from '../controllers/matchController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.get('/', getMatches);
router.get('/count', getMatchCount);
router.delete('/:matchId', unmatch);

export default router;
