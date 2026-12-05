import mongoose from 'mongoose';
import { MEMBERSHIP_PLANS } from '../utils/constants.js';

const membershipSchema = new mongoose.Schema(
  {
    plan: { type: String, enum: ['free', 'gold', 'premium'], default: 'free' },
    since: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    superLikesRemaining: { type: Number, default: MEMBERSHIP_PLANS.free.superLikesPerDay, min: 0 },
    boostsRemaining: { type: Number, default: 0, min: 0 },
    lastAllowanceAt: { type: Date, default: Date.now },
    lastBoostAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      match: [/^\+234[789][01]\d{8}$/, 'Invalid Nigerian phone number'],
    },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    status: {
      type: String,
      enum: ['active', 'suspended', 'banned', 'deleted'],
      default: 'active',
      index: true,
    },
    statusReason: { type: String, maxlength: 500, default: null },
    suspendedUntil: { type: Date, default: null },
    phoneVerifiedAt: { type: Date, required: true, default: Date.now },
    profile: { type: mongoose.Schema.Types.ObjectId, ref: 'Profile', default: null },
    onboardingComplete: { type: Boolean, default: false, index: true },
    membership: { type: membershipSchema, default: () => ({}) },
    lastActiveAt: { type: Date, default: Date.now, index: true },
    lastLoginAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0, select: false },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        delete ret.tokenVersion;
        return ret;
      },
    },
  }
);

userSchema.index({ status: 1, createdAt: -1 });
userSchema.index({ lastActiveAt: -1 });
userSchema.index({ role: 1, status: 1 });

userSchema.methods.isEffectivelyActive = function isEffectivelyActive() {
  if (this.status === 'active') return true;
  if (this.status === 'suspended' && this.suspendedUntil && this.suspendedUntil <= new Date()) return true;
  return false;
};

export default mongoose.models.User || mongoose.model('User', userSchema);
