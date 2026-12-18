import mongoose, { Schema, type Document } from 'mongoose';
import {
  INITIAL_SIGNUP_CREDITS,
  INTERVIEWER_PERSONAS,
  VOICE_LANGUAGES,
  type InterviewerPersona,
  type VoiceLanguage,
} from '@interviewiq/shared';

export interface IUser extends Document {
  name: string;
  email: string;
  avatarUrl?: string;
  authProvider: 'google' | 'email' | 'demo';
  firebaseUid?: string;
  passwordHash?: string;
  role: 'user' | 'admin';
  credits: number;
  streakCount: number;
  lastPracticeDate?: Date;
  leaderboardOptIn: boolean;
  displayAlias?: string;
  preferredPersona: InterviewerPersona;
  preferredVoice: VoiceLanguage;
  referralCode: string;
  referredBy?: mongoose.Types.ObjectId;
  notifications: Array<{
    _id?: mongoose.Types.ObjectId;
    title: string;
    message: string;
    type: 'info' | 'warning' | 'success';
    read: boolean;
    createdAt: Date;
  }>;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['info', 'warning', 'success'], default: 'info' },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    avatarUrl: { type: String },
    authProvider: { type: String, enum: ['google', 'email', 'demo'], default: 'google' },
    firebaseUid: { type: String, sparse: true, unique: true },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    credits: { type: Number, default: INITIAL_SIGNUP_CREDITS, min: 0 },
    streakCount: { type: Number, default: 0, min: 0 },
    lastPracticeDate: { type: Date },
    leaderboardOptIn: { type: Boolean, default: false },
    displayAlias: { type: String, trim: true, maxlength: 40 },
    preferredPersona: { type: String, enum: INTERVIEWER_PERSONAS, default: 'female' },
    preferredVoice: { type: String, enum: VOICE_LANGUAGES, default: 'en-US' },
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    referredBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notifications: { type: [notificationSchema], default: [] },
    deletedAt: { type: Date, index: true },
  },
  { timestamps: true },
);

userSchema.index({ leaderboardOptIn: 1, deletedAt: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
