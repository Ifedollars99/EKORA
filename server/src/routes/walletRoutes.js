import express from 'express';
import {
  completeSandboxCoinPurchase,
  createCoinPurchase,
  getWallet,
  getWalletPurchases,
  getWalletTransactions,
  verifyPurchase,
} from '../controllers/walletController.js';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { purchaseLimiter } from '../middleware/rateLimits.js';

const router = express.Router();
router.use(authenticate, requireOnboarding);

router.get('/', getWallet);
router.get('/transactions', getWalletTransactions);
router.get('/purchases', getWalletPurchases);
router.post('/purchases', purchaseLimiter, createCoinPurchase);
router.get('/purchases/:reference/verify', purchaseLimiter, verifyPurchase);
router.post('/purchases/:reference/sandbox-complete', purchaseLimiter, completeSandboxCoinPurchase);

export default router;
