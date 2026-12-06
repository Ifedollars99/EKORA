import mongoose from 'mongoose';

const communityJoinRequestSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending', index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

communityJoinRequestSchema.index({ community: 1, status: 1, createdAt: -1 });
communityJoinRequestSchema.index({ user: 1, status: 1 });
communityJoinRequestSchema.index({ community: 1, user: 1, status: 1 });

export default mongoose.models.CommunityJoinRequest ||
  mongoose.model('CommunityJoinRequest', communityJoinRequestSchema);
