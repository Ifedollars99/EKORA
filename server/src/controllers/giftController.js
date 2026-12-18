import {
  getGiftRecipientOptions,
  getGiftSummary,
  listGiftCatalog,
  listReceivedGifts,
  listSentGifts,
  sendGift,
} from '../services/giftService.js';
import { asyncHandler } from '../utils/AppError.js';

export const getGiftCatalog = asyncHandler(async (_req, res) => {
  const catalog = await listGiftCatalog();
  res.json({ success: true, data: { catalog } });
});

export const getGiftRecipients = asyncHandler(async (req, res) => {
  const data = await getGiftRecipientOptions(req.user._id, { q: req.query.q });
  res.json({ success: true, data });
});

export const sendUserGift = asyncHandler(async (req, res) => {
  const data = await sendGift({
    senderId: req.user._id,
    giftKey: req.body?.giftKey,
    recipientType: req.body?.recipientType,
    recipientUserId: req.body?.recipientUserId || null,
    communityId: req.body?.communityId || null,
    message: req.body?.message || '',
    idempotencyKey: req.body?.idempotencyKey,
  });
  res.status(201).json({ success: true, data });
});

export const getSentGifts = asyncHandler(async (req, res) => {
  const gifts = await listSentGifts(req.user._id, { limit: req.query.limit });
  res.json({ success: true, data: { gifts } });
});

export const getReceivedGifts = asyncHandler(async (req, res) => {
  const gifts = await listReceivedGifts(req.user._id, { limit: req.query.limit });
  res.json({ success: true, data: { gifts } });
});

export const getGiftTotals = asyncHandler(async (req, res) => {
  const summary = await getGiftSummary(req.user._id);
  res.json({ success: true, data: summary });
});
