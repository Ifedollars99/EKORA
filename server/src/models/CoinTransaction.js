import mongoose from 'mongoose';

const coinTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Every ledger entry is keyed. A retried request or webhook can only ever
    // produce one row and one wallet change for the same operation.
    idempotencyKey: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: ['purchase', 'gift_sent', 'bonus', 'refund', 'admin_adjustment'],
      required: true,
      index: true,
    },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    description: { type: String, default: '', maxlength: 200 },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'CoinPurchase', default: null },
    gift: { type: mongoose.Schema.Types.ObjectId, ref: 'Gift', default: null },
    counterparty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

coinTransactionSchema.index({ user: 1, createdAt: -1 });
coinTransactionSchema.index({ user: 1, type: 1, createdAt: -1 });

export default mongoose.models.CoinTransaction || mongoose.model('CoinTransaction', coinTransactionSchema);
