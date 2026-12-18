import mongoose, { Schema, type Document } from 'mongoose';

export interface IBadge extends Document {
  slug: string;
  name: string;
  description: string;
  icon: string;
}

const badgeSchema = new Schema<IBadge>(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, required: true },
  },
  { timestamps: true },
);

export const Badge = mongoose.model<IBadge>('Badge', badgeSchema);

export interface IUserBadge extends Document {
  userId: mongoose.Types.ObjectId;
  badgeSlug: string;
  awardedAt: Date;
}

const userBadgeSchema = new Schema<IUserBadge>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  badgeSlug: { type: String, required: true },
  awardedAt: { type: Date, default: Date.now },
});

userBadgeSchema.index({ userId: 1, badgeSlug: 1 }, { unique: true });

export const UserBadge = mongoose.model<IUserBadge>('UserBadge', userBadgeSchema);
