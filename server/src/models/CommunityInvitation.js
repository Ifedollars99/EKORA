import mongoose from 'mongoose';

const communityInvitationSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    inviter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    invitee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'revoked', 'expired'],
      default: 'pending',
      index: true,
    },
    respondedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
  },
  { timestamps: true }
);

communityInvitationSchema.index({ community: 1, invitee: 1, status: 1 });
communityInvitationSchema.index({ invitee: 1, status: 1, createdAt: -1 });
communityInvitationSchema.index({ community: 1, status: 1, createdAt: -1 });

export default mongoose.models.CommunityInvitation ||
  mongoose.model('CommunityInvitation', communityInvitationSchema);
