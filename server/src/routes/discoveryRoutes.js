import express from 'express';
import { getDiscoveryFeed, discoverSummary } from '../controllers/discoveryController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.get('/', getDiscoveryFeed);
router.get('/summary', discoverSummary);

export default router;
