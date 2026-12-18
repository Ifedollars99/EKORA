import {
  completeSandboxPurchase,
  getWalletOverview,
  initializeCoinPurchase,
  listCoinPurchases,
  listWalletTransactions,
  verifyCoinPurchase,
} from '../services/walletService.js';
import { asyncHandler } from '../utils/AppError.js';

export const getWallet = asyncHandler(async (req, res) => {
  const data = await getWalletOverview(req.user._id);
  res.json({ success: true, data });
});

export const getWalletTransactions = asyncHandler(async (req, res) => {
  const transactions = await listWalletTransactions(req.user._id, { limit: req.query.limit });
  res.json({ success: true, data: { transactions } });
});

export const getWalletPurchases = asyncHandler(async (req, res) => {
  const purchases = await listCoinPurchases(req.user._id, { limit: req.query.limit });
  res.json({ success: true, data: { purchases } });
});

export const createCoinPurchase = asyncHandler(async (req, res) => {
  const data = await initializeCoinPurchase({
    user: req.user,
    packageKey: req.body?.packageKey,
  });
  res.status(201).json({ success: true, data });
});

export const verifyPurchase = asyncHandler(async (req, res) => {
  const data = await verifyCoinPurchase({
    userId: req.user._id,
    reference: req.params.reference,
  });
  res.json({ success: true, data });
});

export const completeSandboxCoinPurchase = asyncHandler(async (req, res) => {
  const data = await completeSandboxPurchase({
    userId: req.user._id,
    reference: req.params.reference,
  });
  res.json({ success: true, data });
});
