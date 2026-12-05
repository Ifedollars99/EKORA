import express from 'express';
import {
  boostProfile,
  deletePhoto,
  getMyProfile,
  requestVerification,
  setPrimaryPhoto,
  updateMyPreferences,
  updateMyProfile,
  uploadPhotos,
} from '../controllers/profileController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimits.js';
import { uploadProfilePhotos } from '../middleware/upload.js';

const router = express.Router();

router.use(authenticate, requireOnboarding);

router.get('/me', getMyProfile);
router.patch('/me', updateMyProfile);
router.patch('/preferences', updateMyPreferences);
router.post('/photos', uploadLimiter, uploadProfilePhotos, uploadPhotos);
router.delete('/photos/:photoId', deletePhoto);
router.patch('/photos/:photoId/primary', setPrimaryPhoto);
router.post('/boost', boostProfile);
router.post('/verification/request', requestVerification);

export default router;
