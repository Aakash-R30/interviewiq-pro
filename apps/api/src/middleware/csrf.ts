import crypto from 'node:crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { Errors } from '../utils/errors.js';

export const CSRF_COOKIE_NAME = 'iq_csrf_secret';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const CSRF_EXEMPT_PATHS = new Set([
  '/api/payment/webhook',
  '/api/v1/payment/webhook',
  '/api/auth/google',
  '/api/v1/auth/google',
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/demo',
  '/api/v1/auth/refresh',
]);

export function getCsrfCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

function signCsrfSecret(secretValue: string, nonce: string): string {
  const mac = crypto
    .createHmac('sha256', env.CSRF_SECRET)
    .update(`${secretValue}:${nonce}`)
    .digest('hex');
  return `${nonce}.${mac}`;
}

export function issueCsrfToken(req: Request, res: Response): string {
  let secretValue = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  if (!secretValue || secretValue.length < 16) {
    secretValue = crypto.randomBytes(24).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, secretValue, getCsrfCookieOptions());
  }
  const nonce = crypto.randomBytes(12).toString('hex');
  const token = signCsrfSecret(secretValue, nonce);
  res.setHeader('X-CSRF-Token', token);
  return token;
}

function isOriginAllowed(originOrReferer: string): boolean {
  try {
    const parsed = new URL(originOrReferer);
    const origin = `${parsed.protocol}//${parsed.host}`;
    return env.corsOriginList.includes(origin);
  } catch {
    return false;
  }
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  if (CSRF_EXEMPT_PATHS.has(req.path)) {
    // Still verify Origin header if browser sent one on login/auth routes
    const origin = req.headers.origin;
    if (origin && env.corsOriginList.length > 0 && !isOriginAllowed(origin)) {
      next(Errors.forbidden('Origin not allowed'));
      return;
    }
    next();
    return;
  }

  // Bearer token requests are not automatically sent by browsers and are CSRF-safe
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    next();
    return;
  }

  // Only enforce CSRF when cookie authentication is present
  const hasAuthCookie = Boolean(req.cookies?.access_token || req.cookies?.refresh_token);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const origin = req.headers.origin ?? req.headers.referer;
  if (origin && env.corsOriginList.length > 0 && !isOriginAllowed(origin)) {
    next(Errors.csrfInvalid('Origin verification failed'));
    return;
  }

  const secretValue = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.headers['x-csrf-token'];
  if (!secretValue || typeof headerToken !== 'string') {
    next(Errors.csrfInvalid());
    return;
  }

  const dotIdx = headerToken.indexOf('.');
  if (dotIdx <= 0) {
    next(Errors.csrfInvalid());
    return;
  }

  const nonce = headerToken.slice(0, dotIdx);
  const expected = signCsrfSecret(secretValue, nonce);
  const actualBuf = Buffer.from(headerToken, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    next(Errors.csrfInvalid());
    return;
  }

  next();
}
