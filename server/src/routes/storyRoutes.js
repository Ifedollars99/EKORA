import express from 'express';
import {
  createStory,
  deleteStory,
  getAudienceOptions,
  getStory,
  getStoryInsights,
  getStoryMedia,
  getStoryMeta,
  getStoryTray,
  reactToStory,
  replyToStory,
  viewStory,
} from '../controllers/storyController.js';
import { authenticate, authenticateMedia, requireOnboarding } from '../middleware/auth.js';
import { messageLimiter, uploadLimiter } from '../middleware/rateLimits.js';
import { uploadStoryMedia } from '../middleware/upload.js';

const router = express.Router();

// Story media is private. The access token may travel in the query string
// because <img>, <video> and download requests cannot set an Authorization
// header.
router.get('/:storyId/media', authenticateMedia, requireOnboarding, getStoryMedia);

router.use(authenticate, requireOnboarding);

router.get('/meta', getStoryMeta);
router.get('/tray', getStoryTray);
router.get('/audience-options', getAudienceOptions);
router.post('/', uploadLimiter, uploadStoryMedia, createStory);

router.get('/:storyId', getStory);
router.post('/:storyId/view', viewStory);
router.post('/:storyId/reactions', reactToStory);
router.post('/:storyId/replies', messageLimiter, replyToStory);
router.get('/:storyId/insights', getStoryInsights);
router.delete('/:storyId', deleteStory);

export default router;
