import mongoose from 'mongoose';
import { COMMUNITY_ROLE_VALUES } from '../utils/constants.js';

const communityMemberSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: COMMUNITY_ROLE_VALUES, default: 'member' },
    status: { type: String, enum: ['active', 'banned'], default: 'active', index: true },
    joinedAt: { type: Date, default: Date.now },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastReadAt: { type: Date, default: Date.now },
    mutedUntil: { type: Date, default: null },
    mutedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

communityMemberSchema.index({ community: 1, user: 1 }, { unique: true });
communityMemberSchema.index({ user: 1, status: 1, lastReadAt: -1 });
communityMemberSchema.index({ community: 1, status: 1, role: 1 });

communityMemberSchema.methods.isStaff = function isStaff() {
  return ['owner', 'admin', 'moderator'].includes(this.role);
};

communityMemberSchema.methods.canManageSettings = function canManageSettings() {
  return ['owner', 'admin'].includes(this.role);
};

communityMemberSchema.methods.canManageMembers = function canManageMembers() {
  return ['owner', 'admin'].includes(this.role);
};

communityMemberSchema.methods.isMuted = function isMuted() {
  return Boolean(this.mutedUntil && this.mutedUntil > new Date());
};

export default mongoose.models.CommunityMember || mongoose.model('CommunityMember', communityMemberSchema);
