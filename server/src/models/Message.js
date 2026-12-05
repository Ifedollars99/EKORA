import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, maxlength: 500 },
    width: Number,
    height: Number,
    filename: { type: String, required: true, maxlength: 255 },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['text', 'image'], default: 'text' },
    text: { type: String, trim: true, maxlength: 2000, default: '' },
    image: { type: imageSchema, default: null },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    flagged: { type: Boolean, default: false },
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

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index({ conversation: 1, readBy: 1 });
messageSchema.pre('validate', function ensureContent(next) {
  if (this.type === 'text' && !this.text?.trim()) {
    return next(new Error('Message cannot be empty.'));
  }
  if (this.type === 'image' && !this.image?.url) {
    return next(new Error('Image attachment is required.'));
  }
  next();
});

export default mongoose.models.Message || mongoose.model('Message', messageSchema);
