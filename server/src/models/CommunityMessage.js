import mongoose from 'mongoose';

const privateImageSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, maxlength: 255 },
    width: Number,
    height: Number,
  },
  { _id: false }
);

const communityMessageSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['text', 'image', 'system'], default: 'text' },
    text: { type: String, trim: true, maxlength: 2000, default: '' },
    image: { type: privateImageSchema, default: null },
    hidden: { type: Boolean, default: false, index: true },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    hiddenAt: { type: Date, default: null },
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

communityMessageSchema.index({ community: 1, createdAt: -1 });
communityMessageSchema.index({ community: 1, sender: 1 });

export default mongoose.models.CommunityMessage ||
  mongoose.model('CommunityMessage', communityMessageSchema);
