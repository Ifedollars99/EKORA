import express from 'express';
import { createReport, getMyReports } from '../controllers/reportController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { reportLimiter } from '../middleware/rateLimits.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);
router.post('/', reportLimiter, createReport);
router.get('/mine', getMyReports);

export default router;
