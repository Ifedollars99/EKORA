import express from 'express';
import {
  authConfig,
  getMe,
  logout,
  logoutAllDevices,
  registerProfile,
  requestOtp,
  verifyOtp,
} from '../controllers/authController.js';
import { authenticate, authenticateRegistration } from '../middleware/auth.js';
import { loginLimiter, otpRequestLimiter, otpVerifyLimiter, uploadLimiter } from '../middleware/rateLimits.js';
import { uploadProfilePhotos } from '../middleware/upload.js';

const router = express.Router();

router.get('/config', authConfig);
router.post('/request-otp', otpRequestLimiter, requestOtp);
router.post('/verify-otp', otpVerifyLimiter, verifyOtp);
router.post(
  '/register',
  uploadLimiter,
  authenticateRegistration,
  uploadProfilePhotos,
  registerProfile
);
router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.post('/logout-all', loginLimiter, authenticate, logoutAllDevices);

export default router;
