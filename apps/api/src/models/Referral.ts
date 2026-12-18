import mongoose, { Schema, type Document } from 'mongoose';

export interface IReferral extends Document {
  referrerId: mongoose.Types.ObjectId;
  refereeId: mongoose.Types.ObjectId;
  referralCode: string;
  bonusCredits: number;
  status: 'pending' | 'awarded';
  createdAt: Date;
}

const referralSchema = new Schema<IReferral>(
  {
    referrerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refereeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    referralCode: { type: String, required: true, uppercase: true },
    bonusCredits: { type: Number, default: 50 },
    status: { type: String, enum: ['pending', 'awarded'], default: 'awarded' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Referral = mongoose.model<IReferral>('Referral', referralSchema);
