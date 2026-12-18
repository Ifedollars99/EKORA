import mongoose from 'mongoose';

const walletSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    balance: { type: Number, default: 0, min: 0 },
    totalPurchased: { type: Number, default: 0, min: 0 },
    totalSpent: { type: Number, default: 0, min: 0 },
    // Applied operation keys make debits and credits idempotent at the wallet
    // document level. The unique key check and balance guard happen in one
    // atomic findOneAndUpdate, so two requests can never spend the same coins.
    appliedKeys: { type: [String], default: [], select: false },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

walletSchema.index({ balance: -1 });

export default mongoose.models.Wallet || mongoose.model('Wallet', walletSchema);
