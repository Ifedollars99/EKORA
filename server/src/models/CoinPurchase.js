import mongoose from 'mongoose';

const coinPurchaseSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reference: { type: String, required: true, unique: true, index: true },
    packageKey: { type: String, required: true },
    packageName: { type: String, default: '' },
    coins: { type: Number, required: true, min: 1 },
    amountNgn: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'NGN' },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'abandoned'],
      default: 'pending',
      index: true,
    },
    provider: { type: String, enum: ['paystack', 'sandbox'], default: 'paystack' },
    providerReference: { type: String, default: null, index: true },
    authorizationUrl: { type: String, default: null, maxlength: 1000 },
    accessCode: { type: String, default: null, maxlength: 200 },
    channel: { type: String, default: null },
    sandbox: { type: Boolean, default: false },
    failureReason: { type: String, default: null, maxlength: 500 },
    paidAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    creditedAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

coinPurchaseSchema.index({ user: 1, createdAt: -1 });
coinPurchaseSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.CoinPurchase || mongoose.model('CoinPurchase', coinPurchaseSchema);
