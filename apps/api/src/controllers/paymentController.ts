import type { Request, Response } from 'express';
import {
  paymentOrderRequestSchema,
  paymentVerifyRequestSchema,
  promoRedeemRequestSchema,
} from '@interviewiq/shared';
import { env } from '../config/env.js';
import { Payment } from '../models/Payment.js';
import { PromoCode } from '../models/PromoCode.js';
import { User } from '../models/User.js';
import {
  createPaymentOrder,
  finalizePaidPayment,
  generateReceiptPdfBuffer,
  getEffectivePaymentSecret,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/paymentService.js';
import { creditAccountIdempotent } from '../services/creditService.js';
import { getPlatformSettings } from '../services/settingsService.js';
import { Errors } from '../utils/errors.js';

export async function getPlansController(_req: Request, res: Response): Promise<void> {
  const settings = await getPlatformSettings();
  res.status(200).json({
    plans: settings.pricingPlans,
    creditCosts: settings.creditCosts,
  });
}

export async function createPaymentOrderController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = paymentOrderRequestSchema.parse(req.body);
  const order = await createPaymentOrder({
    userId: req.authUser.userId,
    planId: input.planId,
    promoCode: input.promoCode,
  });
  res.status(201).json(order);
}

export async function verifyPaymentController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = paymentVerifyRequestSchema.parse(req.body);

  const secret = getEffectivePaymentSecret();
  const valid = verifyRazorpayPaymentSignature(
    input.razorpay_order_id,
    input.razorpay_payment_id,
    input.razorpay_signature,
    secret,
  );

  if (!valid) {
    await Payment.updateOne(
      { razorpayOrderId: input.razorpay_order_id, userId: req.authUser.userId, status: 'created' },
      { $set: { status: 'failed', failureReason: 'Invalid HMAC signature' } },
    );
    throw Errors.paymentInvalid('Invalid Razorpay payment signature');
  }

  const result = await finalizePaidPayment({
    orderId: input.razorpay_order_id,
    paymentId: input.razorpay_payment_id,
    userId: req.authUser.userId,
    viaWebhook: false,
  });

  res.status(200).json({
    verified: true,
    alreadyProcessed: result.alreadyProcessed,
    creditsBalance: result.creditsBalance,
    payment: result.payment,
  });
}

export async function paymentWebhookController(req: Request, res: Response): Promise<void> {
  const signature = req.headers['x-razorpay-signature'];
  const webhookSecret =
    env.MOCK_PAYMENTS || !env.RAZORPAY_WEBHOOK_SECRET
      ? 'mock_webhook_secret_key'
      : env.RAZORPAY_WEBHOOK_SECRET;

  if (typeof signature !== 'string' || !req.rawBody) {
    throw Errors.paymentInvalid('Missing webhook signature or payload');
  }

  const valid = verifyRazorpayWebhookSignature(req.rawBody, signature, webhookSecret);
  if (!valid) {
    throw Errors.paymentInvalid('Invalid webhook signature');
  }

  const event = req.body as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          error_description?: string;
        };
      };
    };
  };

  const entity = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && entity?.order_id && entity?.id) {
    await finalizePaidPayment({
      orderId: entity.order_id,
      paymentId: entity.id,
      viaWebhook: true,
    });
  } else if (event.event === 'payment.failed' && entity?.order_id) {
    await Payment.updateOne(
      { razorpayOrderId: entity.order_id, status: { $ne: 'paid' } },
      {
        $set: {
          status: 'failed',
          failureReason: entity.error_description ?? 'Payment failed at gateway',
          webhookVerified: true,
        },
      },
    );
  }

  res.status(200).json({ received: true });
}

export async function getPaymentHistoryController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const payments = await Payment.find({ userId: req.authUser.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.status(200).json({ payments });
}

export async function downloadReceiptController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const payment = await Payment.findById(req.params.paymentId);
  if (!payment) throw Errors.notFound('Payment not found');
  if (String(payment.userId) !== req.authUser.userId && req.authUser.role !== 'admin') {
    throw Errors.forbidden();
  }
  const user = await User.findById(payment.userId);
  if (!user) throw Errors.notFound('User not found');

  const pdfBuffer = await generateReceiptPdfBuffer(payment, user);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="receipt-${payment.receiptNumber}.pdf"`,
  );
  res.status(200).send(pdfBuffer);
}

export async function redeemPromoController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const { code } = promoRedeemRequestSchema.parse(req.body);

  const promo = await PromoCode.findOne({ code, isActive: true });
  if (!promo) throw Errors.badRequest('Invalid or inactive promo code');
  if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) {
    throw Errors.badRequest('Promo code expired');
  }
  if (promo.usedCount >= promo.maxUses) {
    throw Errors.badRequest('Promo code usage limit reached');
  }
  if (promo.type !== 'bonus_credits') {
    res.status(200).json({
      type: 'discount_pct',
      value: promo.value,
      message: `Discount code ${promo.code} gives ${promo.value}% off on checkout.`,
    });
    return;
  }

  // Atomic check-and-increment for single redemption per user
  const claimed = await PromoCode.findOneAndUpdate(
    {
      _id: promo._id,
      usedCount: { $lt: promo.maxUses },
      usedBy: { $ne: req.authUser.userId },
    },
    {
      $inc: { usedCount: 1 },
      $addToSet: { usedBy: req.authUser.userId },
    },
    { returnDocument: 'after' },
  );

  if (!claimed) {
    throw Errors.conflict('You have already redeemed this promo code or its quota expired');
  }

  const credited = await creditAccountIdempotent({
    userId: req.authUser.userId,
    amount: promo.value,
    reason: 'promo_redeem',
    refId: `promo:${promo.code}`,
    note: `Redeemed promo code ${promo.code}`,
  });

  res.status(200).json({
    type: 'bonus_credits',
    creditsAdded: promo.value,
    creditsBalance: credited.balanceAfter,
    message: `Added ${promo.value} bonus credits!`,
  });
}
