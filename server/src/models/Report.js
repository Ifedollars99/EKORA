import mongoose from 'mongoose';
import { REPORT_REASON_VALUES } from '../utils/constants.js';

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetType: { type: String, enum: ['user', 'message', 'photo'], required: true },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    photoId: { type: mongoose.Schema.Types.ObjectId, default: null },
    reason: { type: String, enum: REPORT_REASON_VALUES, required: true },
    details: { type: String, maxlength: 1200, default: '' },
    status: { type: String, enum: ['pending', 'reviewing', 'resolved', 'dismissed'], default: 'pending', index: true },
    adminNote: { type: String, maxlength: 1200, default: '' },
    actionTaken: { type: String, maxlength: 120, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ targetUser: 1, createdAt: -1 });
reportSchema.index({ reporter: 1, createdAt: -1 });

export default mongoose.models.Report || mongoose.model('Report', reportSchema);
