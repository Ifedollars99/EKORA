import mongoose from 'mongoose';
import { MEMBERSHIP_PLANS } from '../utils/constants.js';

const subscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, enum: ['free', 'gold', 'premium'], required: true },
    status: {
      type: String,
      enum: ['pending', 'active', 'cancelled', 'expired'],
      default: 'pending',
      index: true,
    },
    priceNgn: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: 'NGN' },
    interval: { type: String, enum: ['month', 'year'], default: 'month' },
    provider: { type: String, enum: ['none', 'paystack'], default: 'none' },
    providerReference: { type: String, default: null, index: true },
    features: { type: [String], default: [] },
    startedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null, index: true },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

subscriptionSchema.index({ user: 1, createdAt: -1 });
subscriptionSchema.index({ user: 1, status: 1 });

subscriptionSchema.statics.planDetails = (plan) => MEMBERSHIP_PLANS[plan] || null;

export default mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema);
