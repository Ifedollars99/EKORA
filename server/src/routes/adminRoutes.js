import express from 'express';
import {
  createAdminGift,
  getAdminGiftCatalog,
  updateAdminGift,
} from '../controllers/adminGiftController.js';
import {
  getDashboardStats,
  getUserDetail,
  listPhotos,
  listPhotoQueueCount,
  listReports,
  listUsers,
  reviewPhoto,
  updateReport,
  updateUserPlan,
  updateUserStatus,
  updateVerification,
} from '../controllers/adminController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/stats', getDashboardStats);
router.get('/users', listUsers);
router.get('/users/:userId', getUserDetail);
router.patch('/users/:userId/status', updateUserStatus);
router.patch('/users/:userId/verification', updateVerification);
router.patch('/users/:userId/plan', updateUserPlan);
router.get('/reports', listReports);
router.patch('/reports/:reportId', updateReport);
router.get('/photos/queue-count', listPhotoQueueCount);
router.get('/photos', listPhotos);
router.patch('/photos/:userId/:photoId', reviewPhoto);
router.get('/gifts', getAdminGiftCatalog);
router.post('/gifts', createAdminGift);
router.patch('/gifts/:giftId', updateAdminGift);

export default router;
