import mongoose from 'mongoose';

const streakSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      unique: true,
      index: true,
    },
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (users) => Array.isArray(users) && users.length === 2,
        message: 'A streak must have exactly two participants.',
      },
      required: true,
    },
    currentCount: { type: Number, default: 0, min: 0 },
    longestCount: { type: Number, default: 0, min: 0 },
    currentStartDay: { type: String, default: null, maxlength: 10 },
    lastCompletedDay: { type: String, default: null, maxlength: 10, index: true },
    lastExtendedAt: { type: Date, default: null },
    // Milestones already celebrated during the current run. Resets when a new
    // run begins so a fresh streak can celebrate its own milestones.
    milestonesThisRun: { type: [Number], default: [] },
    nudgeDay: { type: String, default: null, maxlength: 10 },
    warningDay: { type: String, default: null, maxlength: 10 },
    lastExpiredDay: { type: String, default: null, maxlength: 10 },
  },
  { timestamps: true, optimisticConcurrency: true }
);

export default mongoose.models.Streak || mongoose.model('Streak', streakSchema);
