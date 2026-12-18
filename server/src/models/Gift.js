import mongoose from 'mongoose';
import { GIFT_RECIPIENT_TYPE_VALUES } from '../utils/constants.js';

const giftSnapshotSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    icon: { type: String, required: true },
    category: { type: String, required: true },
    animation: { type: String, default: 'none' },
    priceCoins: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const giftSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipientType: { type: String, required: true, enum: GIFT_RECIPIENT_TYPE_VALUES, index: true },
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    recipientCommunity: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', default: null, index: true },
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    catalog: { type: mongoose.Schema.Types.ObjectId, ref: 'GiftCatalog', required: true },
    gift: { type: giftSnapshotSchema, required: true },
    priceCoins: { type: Number, required: true, min: 1 },
    message: { type: String, trim: true, maxlength: 240, default: '' },
    status: { type: String, enum: ['pending', 'sent', 'failed', 'refunded'], default: 'pending', index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

giftSchema.index({ recipientUser: 1, status: 1, createdAt: -1 });
giftSchema.index({ sender: 1, status: 1, createdAt: -1 });
giftSchema.index({ recipientCommunity: 1, recipientType: 1, status: 1, createdAt: -1 });

export default mongoose.models.Gift || mongoose.model('Gift', giftSchema);
