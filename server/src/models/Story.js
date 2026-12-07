import mongoose from 'mongoose';

const overlaySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['text', 'emoji'], default: 'text' },
    text: { type: String, required: true, trim: true, maxlength: 120 },
    x: { type: Number, default: 50, min: 0, max: 100 },
    y: { type: Number, default: 50, min: 0, max: 100 },
    size: { type: Number, default: 28, min: 14, max: 64 },
    color: { type: String, default: '#FFFFFF', maxlength: 20 },
    rotation: { type: Number, default: 0, min: -30, max: 30 },
  },
  { _id: false }
);

const mediaSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['image', 'video'], required: true },
    filename: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, required: true, maxlength: 100 },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    durationMs: { type: Number, default: null, min: 0 },
    size: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const audienceSchema = new mongoose.Schema(
  {
    matches: { type: Boolean, default: false },
    communities: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Community' }],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 20,
        message: 'Choose up to 20 communities.',
      },
      default: [],
    },
    users: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 100,
        message: 'Choose up to 100 people.',
      },
      default: [],
    },
  },
  { _id: false }
);

const storySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    media: { type: mediaSchema, required: true },
    caption: { type: String, trim: true, maxlength: 300, default: '' },
    overlays: {
      type: [overlaySchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 8,
        message: 'Add up to 8 text or emoji overlays.',
      },
      default: [],
    },
    audience: {
      type: audienceSchema,
      required: true,
      validate: {
        validator: (value) =>
          Boolean(value?.matches) ||
          (Array.isArray(value?.communities) && value.communities.length > 0) ||
          (Array.isArray(value?.users) && value.users.length > 0),
        message: 'Choose at least one person, match or community for your audience.',
      },
    },
    expiresAt: { type: Date, required: true },
    viewCount: { type: Number, default: 0, min: 0 },
    reactionCount: { type: Number, default: 0, min: 0 },
    replyCount: { type: Number, default: 0, min: 0 },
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

storySchema.index({ owner: 1, expiresAt: 1, createdAt: -1 });
storySchema.index({ 'audience.communities': 1, expiresAt: 1 });
storySchema.index({ 'audience.users': 1, expiresAt: 1 });
storySchema.index({ expiresAt: 1 });

export default mongoose.models.Story || mongoose.model('Story', storySchema);
