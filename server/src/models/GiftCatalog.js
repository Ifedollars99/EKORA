import mongoose from 'mongoose';
import { GIFT_ANIMATION_VALUES, GIFT_CATEGORY_VALUES } from '../utils/constants.js';

const giftCatalogSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    category: { type: String, required: true, enum: GIFT_CATEGORY_VALUES, index: true },
    priceCoins: { type: Number, required: true, min: 1, max: 1000000 },
    icon: { type: String, required: true, trim: true, maxlength: 16 },
    animation: { type: String, enum: GIFT_ANIMATION_VALUES, default: 'none' },
    active: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

giftCatalogSchema.index({ active: 1, category: 1, sortOrder: 1 });

export default mongoose.models.GiftCatalog || mongoose.model('GiftCatalog', giftCatalogSchema);
