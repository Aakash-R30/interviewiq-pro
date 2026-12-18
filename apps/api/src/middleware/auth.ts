import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Errors } from '../utils/errors.js';
import { hashForLog } from '../config/logger.js';

export interface AuthTokenPayload {
  userId: string;
  role: 'user' | 'admin';
}

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: AuthTokenPayload;
    rawBody?: Buffer;
  }
}

export function getAuthCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true, // Fixed baseline defect (`http: true` -> `httpOnly: true`)
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function signAccessToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function issueSessionCookies(
  req: Request,
  res: Response,
  user: { id: string; role: 'user' | 'admin' },
  familyId?: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const rawRefresh = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashToken(rawRefresh);
  const resolvedFamily = familyId ?? crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: user.id,
    tokenHash,
    familyId: resolvedFamily,
    expiresAt,
    userAgent: req.headers['user-agent']?.slice(0, 200),
    ipHash: req.ip ? hashForLog(req.ip) : undefined,
  });

  // 7-day HTTP-only cookie for baseline compatibility + 14-day refresh cookie
  res.cookie('access_token', accessToken, getAuthCookieOptions(7 * 24 * 60 * 60 * 1000));
  res.cookie('refresh_token', rawRefresh, getAuthCookieOptions(14 * 24 * 60 * 60 * 1000));

  return { accessToken, refreshToken: rawRefresh };
}

export function clearSessionCookies(res: Response): void {
  const baseOpts: CookieOptions = {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.clearCookie('access_token', baseOpts);
  res.clearCookie('refresh_token', baseOpts);
}

function extractAccessToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.access_token as string | undefined;
  return cookieToken || null;
}

export async function isAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      next(Errors.unauthorized('Authentication cookie or token missing'));
      return;
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    const user = await User.findOne({ _id: decoded.userId, deletedAt: { $exists: false } })
      .select('_id role')
      .lean();
    if (!user) {
      next(Errors.unauthorized('Account not found or deleted'));
      return;
    }

    req.authUser = {
      userId: String(user._id),
      role: user.role,
    };
    next();
  } catch {
    next(Errors.unauthorized('Invalid or expired session token'));
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractAccessToken(req);
    if (token) {
      const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
      const user = await User.findOne({ _id: decoded.userId, deletedAt: { $exists: false } })
        .select('_id role')
        .lean();
      if (user) {
        req.authUser = { userId: String(user._id), role: user.role };
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.authUser) {
    next(Errors.unauthorized());
    return;
  }
  if (req.authUser.role !== 'admin') {
    next(Errors.forbidden('Administrator access required'));
    return;
  }
  next();
}
