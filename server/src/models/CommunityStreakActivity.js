import mongoose from 'mongoose';
import { COMMUNITY_STREAK_ACTIVITY_VALUES } from '../utils/constants.js';

const communityStreakActivitySchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Server-generated Africa/Lagos calendar day (YYYY-MM-DD). Client clocks
    // and timezones never decide which day a contribution belongs to.
    day: { type: String, required: true, maxlength: 10, index: true },
    kinds: {
      type: [{ type: String, enum: COMMUNITY_STREAK_ACTIVITY_VALUES }],
      default: [],
    },
    firstAt: { type: Date, default: Date.now, required: true },
    lastAt: { type: Date, default: Date.now, required: true },
  },
  { timestamps: true }
);

// The anti-spam guarantee: at most one participation row per member, per
// community, per Lagos day. Repeated messages or taps can add a qualifying
// kind to the same row but can never add a second day.
communityStreakActivitySchema.index({ community: 1, user: 1, day: 1 }, { unique: true });
communityStreakActivitySchema.index({ community: 1, day: 1 });
communityStreakActivitySchema.index({ community: 1, day: -1, user: 1 });

export default mongoose.models.CommunityStreakActivity ||
  mongoose.model('CommunityStreakActivity', communityStreakActivitySchema);
