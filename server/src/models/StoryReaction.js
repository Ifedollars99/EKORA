import mongoose from 'mongoose';

export const STORY_REACTIONS = ['❤️', '😂', '😮', '🔥', '👏', '😍'];

const storyReactionSchema = new mongoose.Schema(
  {
    story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    emoji: { type: String, enum: STORY_REACTIONS, required: true },
  },
  { timestamps: true }
);

storyReactionSchema.index({ story: 1, user: 1 }, { unique: true });
storyReactionSchema.index({ story: 1, emoji: 1 });

export default mongoose.models.StoryReaction || mongoose.model('StoryReaction', storyReactionSchema);
