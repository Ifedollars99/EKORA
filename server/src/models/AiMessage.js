import mongoose from 'mongoose';

const aiMessageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    // Records whether a reply came from the hosted model or the built-in
    // companion. Useful for diagnostics; never exposes provider details.
    mode: { type: String, enum: ['remote', 'local'], default: 'local' },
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

aiMessageSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.AiMessage || mongoose.model('AiMessage', aiMessageSchema);
