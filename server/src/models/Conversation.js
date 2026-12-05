import mongoose from 'mongoose';

const lastMessageSchema = new mongoose.Schema(
  {
    text: { type: String, maxlength: 160, default: '' },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: ['text', 'image', 'system'], default: 'text' },
    at: { type: Date, default: null },
  },
  { _id: false }
);

const readStateSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, unique: true },
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (users) => Array.isArray(users) && users.length === 2,
        message: 'A conversation must have exactly two participants.',
      },
      required: true,
      index: true,
    },
    lastMessage: { type: lastMessageSchema, default: () => ({}) },
    readState: { type: [readStateSchema], default: [] },
    active: { type: Boolean, default: true, index: true },
    hiddenFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ updatedAt: -1 });

conversationSchema.methods.includesUser = function includesUser(userId) {
  return this.participants.some((participant) => String(participant) === String(userId));
};

export default mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
