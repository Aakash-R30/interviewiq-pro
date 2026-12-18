import type { Request, Response } from 'express';
import {
  demoAuthSchema,
  googleAuthSchema,
  loginAuthSchema,
  registerAuthSchema,
} from '@interviewiq/shared';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/RefreshToken.js';
import {
  registerEmailUser,
  rotateRefreshToken,
  serializeUser,
  upsertUserFromOAuth,
  verifyEmailLogin,
  verifyGoogleIdentity,
} from '../services/authService.js';
import { clearSessionCookies, hashToken, issueSessionCookies } from '../middleware/auth.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { Errors } from '../utils/errors.js';

export async function googleAuthController(req: Request, res: Response): Promise<void> {
  const input = googleAuthSchema.parse(req.body ?? {});
  const identity = await verifyGoogleIdentity(input);
  const { user, isNew } = await upsertUserFromOAuth({
    email: identity.email,
    name: identity.name,
    avatarUrl: identity.avatarUrl,
    firebaseUid: identity.firebaseUid,
    authProvider: env.MOCK_AUTH && !env.FIREBASE_PROJECT_ID ? 'demo' : 'google',
  });

  await issueSessionCookies(req, res, { id: String(user._id), role: user.role });
  const csrfToken = issueCsrfToken(req, res);

  res.status(isNew ? 201 : 200).json({
    user: serializeUser(user),
    csrfToken,
    demoMode: env.isDemoLoginAllowed(),
  });
}

export async function registerController(req: Request, res: Response): Promise<void> {
  const input = registerAuthSchema.parse(req.body);
  const user = await registerEmailUser(input);

  await issueSessionCookies(req, res, { id: String(user._id), role: user.role });
  const csrfToken = issueCsrfToken(req, res);

  res.status(201).json({
    user: serializeUser(user),
    csrfToken,
  });
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const input = loginAuthSchema.parse(req.body);
  const user = await verifyEmailLogin(input.email, input.password);

  await issueSessionCookies(req, res, { id: String(user._id), role: user.role });
  const csrfToken = issueCsrfToken(req, res);

  res.status(200).json({
    user: serializeUser(user),
    csrfToken,
  });
}

export async function demoLoginController(req: Request, res: Response): Promise<void> {
  if (!env.isDemoLoginAllowed()) {
    throw Errors.forbidden('Demo login is disabled in production');
  }
  const input = demoAuthSchema.parse(req.body ?? {});
  const isAdmin = input.role === 'admin';
  const email =
    input.email ?? (isAdmin ? env.SEED_ADMIN_EMAIL : 'demo.candidate@interviewiq.local');
  const name = input.name ?? (isAdmin ? 'Admin Reviewer' : 'Demo Candidate');

  const { user } = await upsertUserFromOAuth({
    email,
    name,
    authProvider: 'demo',
    roleOverride: isAdmin ? 'admin' : 'user',
  });

  if (isAdmin && user.role !== 'admin') {
    user.role = 'admin';
    await user.save();
  }

  await issueSessionCookies(req, res, { id: String(user._id), role: user.role });
  const csrfToken = issueCsrfToken(req, res);

  res.status(200).json({
    user: serializeUser(user),
    csrfToken,
    demoMode: true,
  });
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  const rawRefresh = req.cookies?.refresh_token as string | undefined;
  if (!rawRefresh) {
    throw Errors.unauthorized('Refresh token missing');
  }

  const { user, familyId } = await rotateRefreshToken(rawRefresh);
  await issueSessionCookies(req, res, { id: String(user._id), role: user.role }, familyId);
  const csrfToken = issueCsrfToken(req, res);

  res.status(200).json({
    user: serializeUser(user),
    csrfToken,
  });
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const rawRefresh = req.cookies?.refresh_token as string | undefined;
  if (rawRefresh) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(rawRefresh) },
      { $set: { revokedAt: new Date() } },
    ).catch(() => {});
  }
  clearSessionCookies(res);
  res.status(200).json({ message: 'Logged out successfully' });
}

export async function logoutAllController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) {
    throw Errors.unauthorized();
  }
  await RefreshToken.updateMany(
    { userId: req.authUser.userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
  clearSessionCookies(res);
  res.status(200).json({ message: 'All active sessions revoked' });
}

export function getCsrfController(req: Request, res: Response): void {
  const csrfToken = issueCsrfToken(req, res);
  const hasSession = Boolean(req.authUser || req.cookies?.refresh_token);
  res.status(200).json({
    csrfToken,
    hasSession,
    demoLoginEnabled: env.isDemoLoginAllowed(),
    mockModes: {
      ai: env.MOCK_AI,
      payments: env.MOCK_PAYMENTS,
      codeRunner: env.MOCK_CODE_RUNNER,
      auth: env.MOCK_AUTH,
    },
  });
}
