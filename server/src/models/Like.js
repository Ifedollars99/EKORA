import mongoose from 'mongoose';

const likeSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['like', 'superlike', 'pass'], required: true },
    viewedByRecipient: { type: Boolean, default: false },
  },
  { timestamps: true }
);

likeSchema.index({ from: 1, to: 1 }, { unique: true });
likeSchema.index({ to: 1, type: 1, createdAt: -1 });
likeSchema.index({ from: 1, type: 1, createdAt: -1 });

likeSchema.pre('validate', function preventSelfLike(next) {
  if (this.from && this.to && String(this.from) === String(this.to)) {
    return next(new Error('You cannot like your own profile.'));
  }
  next();
});

export default mongoose.models.Like || mongoose.model('Like', likeSchema);
