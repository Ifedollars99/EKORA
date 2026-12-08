import mongoose from 'mongoose';

const streakActivitySchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Server-generated Africa/Lagos calendar day (YYYY-MM-DD). Client clocks
    // and timezones never decide which day a contribution belongs to.
    day: { type: String, required: true, maxlength: 10, index: true },
    kind: {
      type: String,
      enum: ['text', 'image', 'photo_challenge'],
      default: 'text',
      required: true,
    },
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    challengePrompt: { type: String, default: '', maxlength: 180 },
    at: { type: Date, default: Date.now, required: true },
  },
  { timestamps: true }
);

// The anti-spam guarantee: one contribution per member per conversation per
// Lagos day. Extra messages on the same day update nothing.
streakActivitySchema.index({ conversation: 1, user: 1, day: 1 }, { unique: true });
streakActivitySchema.index({ conversation: 1, day: 1 });

export default mongoose.models.StreakActivity || mongoose.model('StreakActivity', streakActivitySchema);
