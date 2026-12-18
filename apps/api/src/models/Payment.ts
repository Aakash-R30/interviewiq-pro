import mongoose, { Schema, type Document } from 'mongoose';

export interface IPayment extends Document {
  userId: mongoose.Types.ObjectId;
  planId: string;
  amountInr: number;
  amountPaise: number;
  credits: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  receiptNumber: string;
  webhookVerified: boolean;
  failureReason?: string;
  promoCodeUsed?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: String, required: true },
    amountInr: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
    credits: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR' },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, sparse: true, unique: true },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    receiptNumber: { type: String, required: true, unique: true },
    webhookVerified: { type: Boolean, default: false },
    failureReason: { type: String },
    promoCodeUsed: { type: String },
  },
  { timestamps: true },
);

paymentSchema.index({ userId: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
