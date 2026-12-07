import mongoose from 'mongoose';

const storyReplySchema = new mongoose.Schema(
  {
    story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

storyReplySchema.index({ story: 1, createdAt: -1 });
storyReplySchema.index({ owner: 1, readAt: 1, createdAt: -1 });

export default mongoose.models.StoryReply || mongoose.model('StoryReply', storyReplySchema);
