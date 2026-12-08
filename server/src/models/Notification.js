import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: {
      type: String,
      enum: [
        'like',
        'superlike',
        'match',
        'message',
        'system',
        'verification',
        'moderation',
        'community',
        'story',
        'streak',
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, maxlength: 500, default: '' },
    link: { type: String, maxlength: 300, default: '/' },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1 });

export default mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
