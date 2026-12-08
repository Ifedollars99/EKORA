import mongoose from 'mongoose';
import { COMMUNITY_STREAK_ACTIVITY_VALUES } from '../utils/constants.js';

const communityStreakSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Community',
      required: true,
      unique: true,
      index: true,
    },
    // Configuration is owned by community administrators. The defaults keep
    // the feature useful for communities created before this release.
    enabled: { type: Boolean, default: true },
    activityKinds: {
      type: [{ type: String, enum: COMMUNITY_STREAK_ACTIVITY_VALUES }],
      default: ['check_in', 'discussion', 'photo_challenge'],
    },
    thresholdType: { type: String, enum: ['count', 'percent'], default: 'percent' },
    thresholdValue: { type: Number, default: 50, min: 1, max: 10000 },
    notifyDaily: { type: Boolean, default: true },
    currentCount: { type: Number, default: 0, min: 0 },
    longestCount: { type: Number, default: 0, min: 0 },
    currentStartDay: { type: String, default: null, maxlength: 10 },
    lastCompletedDay: { type: String, default: null, maxlength: 10, index: true },
    lastExtendedAt: { type: Date, default: null },
    // Milestones already celebrated during the current run. Cleared when a
    // fresh run begins so a new streak can celebrate its own milestones.
    milestonesThisRun: { type: [Number], default: [] },
    nudgeDay: { type: String, default: null, maxlength: 10 },
    lastExpiredDay: { type: String, default: null, maxlength: 10 },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

communityStreakSchema.pre('validate', function validateThreshold(next) {
  if (this.thresholdType === 'percent' && this.thresholdValue > 100) {
    next(new Error('A percentage threshold cannot be above 100.'));
    return;
  }
  next();
});

export default mongoose.models.CommunityStreak ||
  mongoose.model('CommunityStreak', communityStreakSchema);
