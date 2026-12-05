import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    users: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (users) => Array.isArray(users) && users.length === 2,
        message: 'A match must contain exactly two users.',
      },
      required: true,
    },
    pairKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['active', 'unmatched'], default: 'active', index: true },
    matchedAt: { type: Date, default: Date.now },
    unmatchedAt: { type: Date, default: null },
    unmatchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    seenBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

matchSchema.index({ users: 1, status: 1 });
matchSchema.index({ status: 1, matchedAt: -1 });

matchSchema.statics.makePairKey = (firstId, secondId) =>
  [String(firstId), String(secondId)].sort().join(':');

matchSchema.pre('validate', function setPairKey(next) {
  if (Array.isArray(this.users) && this.users.length === 2) {
    this.pairKey = this.constructor.makePairKey(this.users[0], this.users[1]);
  }
  next();
});

export default mongoose.models.Match || mongoose.model('Match', matchSchema);
