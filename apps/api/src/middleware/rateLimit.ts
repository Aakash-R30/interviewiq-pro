import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { ERROR_CODES } from '@interviewiq/shared';
import { env } from '../config/env.js';

function createLimiter(windowMs: number, max: number, keyByUser = false) {
  return rateLimit({
    windowMs,
    max: env.isTest ? 10000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req: Request) => {
      if (keyByUser && req.authUser?.userId) {
        return `user:${req.authUser.userId}`;
      }
      return req.ip ?? 'unknown';
    },
    message: {
      error: {
        code: ERROR_CODES.RATE_LIMITED,
        message: 'Too many requests, please try again shortly.',
      },
    },
  });
}

export const generalLimiter = createLimiter(15 * 60 * 1000, 300);
export const authLimiter = createLimiter(15 * 60 * 1000, 30);
export const aiLimiter = createLimiter(10 * 60 * 1000, 40, true);
export const uploadLimiter = createLimiter(15 * 60 * 1000, 15, true);
export const paymentLimiter = createLimiter(15 * 60 * 1000, 20, true);
