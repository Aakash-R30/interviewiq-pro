import mongoose, { Schema, type Document } from 'mongoose';

export interface IShareLink extends Document {
  interviewId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  token: string;
  isRevoked: boolean;
  includeSpeechAnalytics: boolean;
  expiresAt?: Date;
  viewCount: number;
  createdAt: Date;
}

const shareLinkSchema = new Schema<IShareLink>(
  {
    interviewId: { type: Schema.Types.ObjectId, ref: 'Interview', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true },
    isRevoked: { type: Boolean, default: false },
    includeSpeechAnalytics: { type: Boolean, default: true },
    expiresAt: { type: Date },
    viewCount: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const ShareLink = mongoose.model<IShareLink>('ShareLink', shareLinkSchema);
