import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import { Payment, type IPayment } from '../models/Payment.js';
import { PromoCode } from '../models/PromoCode.js';
import { User } from '../models/User.js';
import { Errors } from '../utils/errors.js';
import { getPlatformSettings } from './settingsService.js';
import { creditAccountIdempotent } from './creditService.js';
import { sendReceiptEmail } from './mailService.js';

function getRazorpayClient(): Razorpay | null {
  if (env.MOCK_PAYMENTS || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return null;
  }
  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string,
): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string,
): boolean {
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function createPaymentOrder(params: {
  userId: string;
  planId: string;
  promoCode?: string;
}) {
  const settings = await getPlatformSettings();
  const plan = settings.pricingPlans.find((p) => p.id === params.planId && p.amountInr > 0);
  if (!plan) {
    throw Errors.badRequest('Invalid paid credit plan selected');
  }

  let finalAmountInr = plan.amountInr;
  let bonusCredits = 0;
  let appliedPromo: string | undefined;

  if (params.promoCode) {
    const codeUpper = params.promoCode.trim().toUpperCase();
    const promo = await PromoCode.findOne({ code: codeUpper, isActive: true });
    if (!promo) {
      throw Errors.badRequest('Promo code is invalid or inactive');
    }
    if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) {
      throw Errors.badRequest('Promo code has expired');
    }
    if (promo.usedCount >= promo.maxUses) {
      throw Errors.badRequest('Promo code usage limit reached');
    }
    if (promo.type === 'discount_pct') {
      const pct = Math.min(80, Math.max(1, promo.value));
      finalAmountInr = Math.max(1, Math.round(plan.amountInr * (1 - pct / 100)));
    } else if (promo.type === 'bonus_credits') {
      bonusCredits = promo.value;
    }
    appliedPromo = promo.code;
  }

  const amountPaise = Math.round(finalAmountInr * 100);
  const totalCredits = plan.credits + bonusCredits;
  const receiptNumber = `IQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const client = getRazorpayClient();
  let orderId: string;

  if (client) {
    const rzpOrder = await client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: receiptNumber,
      notes: {
        userId: params.userId,
        planId: plan.id,
        credits: String(totalCredits),
      },
    });
    orderId = rzpOrder.id;
  } else {
    orderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
  }

  const payment = await Payment.create({
    userId: params.userId,
    planId: plan.id,
    amountInr: finalAmountInr,
    amountPaise,
    credits: totalCredits,
    currency: 'INR',
    razorpayOrderId: orderId,
    status: 'created',
    receiptNumber,
    promoCodeUsed: appliedPromo,
  });

  const mockPaymentId = !client ? `pay_mock_${crypto.randomBytes(6).toString('hex')}` : undefined;
  const mockSignature =
    !client && mockPaymentId
      ? crypto
          .createHmac('sha256', getEffectivePaymentSecret())
          .update(`${payment.razorpayOrderId}|${mockPaymentId}`)
          .digest('hex')
      : undefined;

  return {
    mockMode: !client,
    keyId: client ? env.RAZORPAY_KEY_ID : 'rzp_test_mock_key',
    orderId: payment.razorpayOrderId,
    amount: payment.amountPaise,
    amountInr: payment.amountInr,
    currency: payment.currency,
    credits: payment.credits,
    planName: plan.name,
    receiptNumber: payment.receiptNumber,
    ...(mockPaymentId && mockSignature ? { mockPaymentId, mockSignature } : {}),
  };
}

export function getEffectivePaymentSecret(): string {
  return env.MOCK_PAYMENTS || !env.RAZORPAY_KEY_SECRET
    ? 'mock_razorpay_secret_key'
    : env.RAZORPAY_KEY_SECRET;
}

export async function finalizePaidPayment(params: {
  orderId: string;
  paymentId: string;
  userId?: string;
  viaWebhook: boolean;
}) {
  const query: Record<string, unknown> = {
    razorpayOrderId: params.orderId,
    status: { $ne: 'paid' },
  };
  if (params.userId) {
    query.userId = params.userId;
  }

  // Atomic conditional lock prevents race-condition double crediting
  const payment = await Payment.findOneAndUpdate(
    query,
    {
      $set: {
        status: 'paid',
        razorpayPaymentId: params.paymentId,
        ...(params.viaWebhook ? { webhookVerified: true } : {}),
      },
    },
    { returnDocument: 'after' },
  );

  if (!payment) {
    const existing = await Payment.findOne({ razorpayOrderId: params.orderId }).lean();
    if (!existing) {
      throw Errors.notFound('Payment order not found');
    }
    if (params.userId && String(existing.userId) !== params.userId) {
      throw Errors.forbidden('Payment order does not belong to you');
    }
    const user = await User.findById(existing.userId).select('credits').lean();
    return {
      alreadyProcessed: true,
      payment: existing,
      creditsBalance: user?.credits ?? 0,
    };
  }

  const creditResult = await creditAccountIdempotent({
    userId: String(payment.userId),
    amount: payment.credits,
    reason: 'payment_credit',
    refId: payment.razorpayOrderId,
    note: `Purchased ${payment.planId} (${payment.credits} credits)`,
  });

  if (payment.promoCodeUsed) {
    await PromoCode.updateOne(
      { code: payment.promoCodeUsed },
      { $inc: { usedCount: 1 }, $addToSet: { usedBy: payment.userId } },
    );
  }

  const user = await User.findById(payment.userId).lean();
  if (user) {
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          notifications: {
            $each: [
              {
                title: 'Credits Added',
                message: `${payment.credits} credits added from ${payment.planId.toUpperCase()} pack (Receipt ${payment.receiptNumber}).`,
                type: 'success',
                read: false,
                createdAt: new Date(),
              },
            ],
            $slice: -20,
          },
        },
      },
    );
    await sendReceiptEmail(user, payment).catch(() => {});
  }

  return {
    alreadyProcessed: false,
    payment,
    creditsBalance: creditResult.balanceAfter,
  };
}

export async function generateReceiptPdfBuffer(
  payment: IPayment,
  user: { name: string; email: string },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).fillColor('#0F172A').text('InterviewIQ Pro — Payment Receipt');
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#64748B').text(`Receipt No: ${payment.receiptNumber}`);
    doc.text(`Date: ${new Date(payment.updatedAt).toISOString()}`);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#0F172A').text('Billed To:');
    doc.fontSize(11).fillColor('#334155').text(`${user.name} (${user.email})`);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#0F172A').text('Order Summary');
    doc.moveDown(0.4);
    doc.fontSize(11).fillColor('#334155');
    doc.text(`Plan: ${payment.planId.toUpperCase()}`);
    doc.text(`Credits Issued: ${payment.credits}`);
    doc.text(`Amount Paid: INR ${payment.amountInr.toFixed(2)}`);
    doc.text(`Status: ${payment.status.toUpperCase()}`);
    doc.text(`Order ID: ${payment.razorpayOrderId}`);
    if (payment.razorpayPaymentId) {
      doc.text(`Payment ID: ${payment.razorpayPaymentId}`);
    }

    doc.moveDown(2);
    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text('Thank you for practicing with InterviewIQ Pro. Keep this receipt for your records.');

    doc.end();
  });
}
