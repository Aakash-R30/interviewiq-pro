import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { IPayment } from '../models/Payment.js';

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  if (env.RESEND_API_KEY) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.MAIL_FROM,
          to: [opts.to],
          subject: opts.subject,
          html: opts.html,
        }),
        signal: AbortSignal.timeout(10000),
      });
      return res.ok;
    } catch (err) {
      logger.warn({ err }, 'Resend email failed');
      return false;
    }
  }

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      });
      await transporter.sendMail({
        from: env.MAIL_FROM,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
      });
      return true;
    } catch (err) {
      logger.warn({ err }, 'SMTP email failed');
      return false;
    }
  }

  logger.info({ subject: opts.subject }, 'Email skipped (no SMTP/Resend key configured)');
  return false;
}

export async function sendReceiptEmail(
  user: { name: string; email: string },
  payment: IPayment,
): Promise<void> {
  await sendEmail({
    to: user.email,
    subject: `InterviewIQ Pro Receipt ${payment.receiptNumber} (${payment.credits} credits)`,
    html: `
      <h2>Thank you for your purchase, ${user.name}!</h2>
      <p>Your account has been credited with <strong>${payment.credits} credits</strong>.</p>
      <ul>
        <li>Receipt: <strong>${payment.receiptNumber}</strong></li>
        <li>Plan: ${payment.planId.toUpperCase()}</li>
        <li>Amount: INR ${payment.amountInr.toFixed(2)}</li>
        <li>Order ID: ${payment.razorpayOrderId}</li>
      </ul>
      <p>Good luck with your next interview!</p>
    `,
  });
}
