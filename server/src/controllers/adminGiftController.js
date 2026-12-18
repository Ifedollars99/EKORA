import Gift from '../models/Gift.js';
import GiftCatalog from '../models/GiftCatalog.js';
import {
  getCommunityGiftWall,
  listGiftCatalog,
  serializeGiftCatalog,
} from '../services/giftService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { GIFT_ANIMATION_VALUES, GIFT_CATEGORY_VALUES } from '../utils/constants.js';

const keyPattern = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;

function cleanText(value, { label, min = 0, max = 200, required = false } = {}) {
  const text = String(value ?? '').replace(/\u0000/g, '').trim();
  if (required && !text) throw new AppError(`${label} is required.`, 422, 'VALIDATION_ERROR');
  if (text.length < min) {
    throw new AppError(`${label} must be at least ${min} characters.`, 422, 'VALIDATION_ERROR');
  }
  if (text.length > max) {
    throw new AppError(`${label} must be under ${max} characters.`, 422, 'VALIDATION_ERROR');
  }
  return text;
}

function parseGiftPayload(body, { partial = false } = {}) {
  const payload = {};
  if (!partial || body.name !== undefined) payload.name = cleanText(body.name, { label: 'Gift name', min: 2, max: 80, required: true });
  if (!partial || body.description !== undefined) {
    payload.description = cleanText(body.description, { label: 'Description', max: 300 });
  }
  if (!partial || body.category !== undefined) {
    const category = cleanText(body.category, { label: 'Category', required: true });
    if (!GIFT_CATEGORY_VALUES.includes(category)) {
      throw new AppError('Choose a valid gift category.', 422, 'INVALID_GIFT_CATEGORY');
    }
    payload.category = category;
  }
  if (!partial || body.priceCoins !== undefined) {
    const price = Number(body.priceCoins);
    if (!Number.isInteger(price) || price < 1 || price > 1000000) {
      throw new AppError('Gift price must be a whole number of coins between 1 and 1,000,000.', 422, 'INVALID_GIFT_PRICE');
    }
    payload.priceCoins = price;
  }
  if (!partial || body.icon !== undefined) payload.icon = cleanText(body.icon, { label: 'Gift icon', min: 1, max: 16, required: true });
  if (!partial || body.animation !== undefined) {
    const animation = cleanText(body.animation || 'none', { label: 'Animation' });
    if (!GIFT_ANIMATION_VALUES.includes(animation)) {
      throw new AppError('Choose a valid gift animation.', 422, 'INVALID_GIFT_ANIMATION');
    }
    payload.animation = animation;
  }
  if (body.active !== undefined) payload.active = Boolean(body.active);
  if (body.sortOrder !== undefined) {
    const sortOrder = Number(body.sortOrder);
    payload.sortOrder = Number.isFinite(sortOrder) ? Math.max(0, Math.min(9999, Math.round(sortOrder))) : 0;
  }
  return payload;
}

function giftKeyFor(body) {
  const provided = cleanText(body.key, { label: 'Gift key', max: 60 }).toLowerCase();
  if (provided) {
    if (!keyPattern.test(provided)) {
      throw new AppError('Gift key must use lowercase letters, numbers and hyphens.', 422, 'INVALID_GIFT_KEY');
    }
    return provided;
  }
  const base = cleanText(body.name, { label: 'Gift name', min: 2, max: 80, required: true })
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50)
    .replace(/^-|-$/g, '');
  if (!base || !keyPattern.test(base)) {
    throw new AppError('Enter a valid gift key or use a name that can form one.', 422, 'INVALID_GIFT_KEY');
  }
  return base;
}

export const getAdminGiftCatalog = asyncHandler(async (_req, res) => {
  const [catalog, totals, activeCount] = await Promise.all([
    listGiftCatalog({ includeInactive: true }),
    Gift.aggregate([
      { $match: { status: 'sent' } },
      {
        $group: {
          _id: null,
          giftsSent: { $sum: 1 },
          coinsSpent: { $sum: '$priceCoins' },
        },
      },
    ]),
    GiftCatalog.countDocuments({ active: true }),
  ]);
  const stats = totals[0] || { giftsSent: 0, coinsSpent: 0 };
  res.json({
    success: true,
    data: {
      catalog,
      stats: {
        activeGifts: activeCount,
        giftsSent: stats.giftsSent || 0,
        coinsSpent: stats.coinsSpent || 0,
      },
    },
  });
});

export const createAdminGift = asyncHandler(async (req, res) => {
  const key = giftKeyFor(req.body || {});
  const payload = parseGiftPayload(req.body || {});
  const existing = await GiftCatalog.findOne({ key });
  if (existing) throw new AppError('A gift with that key already exists.', 409, 'GIFT_KEY_EXISTS');
  const gift = await GiftCatalog.create({
    ...payload,
    key,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });
  res.status(201).json({ success: true, data: { gift: serializeGiftCatalog(gift) }, message: 'Gift added to the catalogue.' });
});

export const updateAdminGift = asyncHandler(async (req, res) => {
  const gift = await GiftCatalog.findById(req.params.giftId);
  if (!gift) throw new AppError('Gift not found.', 404, 'GIFT_NOT_FOUND');
  const payload = parseGiftPayload(req.body || {}, { partial: true });
  if (req.body?.key !== undefined) {
    const key = giftKeyFor(req.body);
    if (key !== gift.key) {
      const existing = await GiftCatalog.findOne({ key, _id: { $ne: gift._id } });
      if (existing) throw new AppError('A gift with that key already exists.', 409, 'GIFT_KEY_EXISTS');
      gift.key = key;
    }
  }
  Object.assign(gift, payload, { updatedBy: req.user._id });
  await gift.save();
  res.json({ success: true, data: { gift: serializeGiftCatalog(gift) }, message: 'Gift catalogue updated.' });
});

export const getCommunityGifts = asyncHandler(async (req, res) => {
  const data = await getCommunityGiftWall(req.params.communityId, req.user._id, {
    limit: req.query.limit,
    before: req.query.before,
  });
  res.json({ success: true, data });
});
