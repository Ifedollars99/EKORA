import mongoose from 'mongoose';
import { COMMUNITY_CATEGORY_VALUES } from '../utils/constants.js';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, maxlength: 500 },
    filename: { type: String, required: true, maxlength: 255 },
    width: Number,
    height: Number,
  },
  { _id: false }
);

const lastMessageSchema = new mongoose.Schema(
  {
    text: { type: String, maxlength: 180, default: '' },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: ['text', 'image', 'system'], default: 'text' },
    at: { type: Date, default: null },
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    allowMemberInvites: { type: Boolean, default: true },
    chatEnabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const communitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, minlength: 30, maxlength: 1200 },
    category: { type: String, required: true, enum: COMMUNITY_CATEGORY_VALUES, index: true },
    visibility: { type: String, enum: ['public', 'private'], default: 'public', index: true },
    avatar: { type: imageSchema, default: null },
    cover: { type: imageSchema, default: null },
    tags: {
      type: [{ type: String, trim: true, maxlength: 28 }],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 8,
        message: 'Choose up to 8 tags.',
      },
      default: [],
    },
    rules: { type: String, trim: true, maxlength: 2000, default: '' },
    state: { type: String, trim: true, maxlength: 60, default: '' },
    city: { type: String, trim: true, maxlength: 60, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    memberCount: { type: Number, default: 1, min: 0 },
    messageCount: { type: Number, default: 0, min: 0 },
    giftCount: { type: Number, default: 0, min: 0 },
    giftCoins: { type: Number, default: 0, min: 0 },
    lastMessage: { type: lastMessageSchema, default: null },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    featured: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
    settings: { type: settingsSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

communitySchema.index({ status: 1, category: 1, memberCount: -1 });
communitySchema.index({ status: 1, lastActivityAt: -1 });
communitySchema.index({ name: 'text', description: 'text', tags: 'text' });

export default mongoose.models.Community || mongoose.model('Community', communitySchema);
