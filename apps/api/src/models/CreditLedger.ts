import mongoose, { Schema, type Document } from 'mongoose';

export type LedgerReason =
  | 'signup_bonus'
  | 'interview_start'
  | 'interview_refund'
  | 'payment_credit'
  | 'promo_redeem'
  | 'referral_bonus'
  | 'admin_adjustment';

export interface ICreditLedger extends Document {
  userId: mongoose.Types.ObjectId;
  delta: number;
  balanceAfter: number;
  reason: LedgerReason;
  refId: string;
  note?: string;
  createdAt: Date;
}

const creditLedgerSchema = new Schema<ICreditLedger>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    delta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    reason: {
      type: String,
      enum: [
        'signup_bonus',
        'interview_start',
        'interview_refund',
        'payment_credit',
        'promo_redeem',
        'referral_bonus',
        'admin_adjustment',
      ],
      required: true,
    },
    refId: { type: String, required: true, index: true },
    note: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

creditLedgerSchema.index({ userId: 1, createdAt: -1 });
creditLedgerSchema.index({ userId: 1, reason: 1, refId: 1 }, { unique: true });

export const CreditLedger = mongoose.model<ICreditLedger>('CreditLedger', creditLedgerSchema);
