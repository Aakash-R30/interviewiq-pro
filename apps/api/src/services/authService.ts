import crypto from 'node:crypto';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import bcrypt from 'bcryptjs';
import { INITIAL_SIGNUP_CREDITS } from '@interviewiq/shared';
import { env } from '../config/env.js';
import { User, type IUser } from '../models/User.js';
import { CreditLedger } from '../models/CreditLedger.js';
import { Referral } from '../models/Referral.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Errors } from '../utils/errors.js';
import { creditAccountIdempotent } from './creditService.js';
import { hashToken } from '../middleware/auth.js';

let firebaseInitialized = false;

function getFirebaseAuth(): Auth | null {
  if (
    env.MOCK_AUTH ||
    !env.FIREBASE_PROJECT_ID ||
    !env.FIREBASE_CLIENT_EMAIL ||
    !env.FIREBASE_PRIVATE_KEY
  ) {
    return null;
  }
  if (!firebaseInitialized) {
    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    }
    firebaseInitialized = true;
  }
  return getAuth();
}

export async function verifyGoogleIdentity(input: {
  idToken?: string;
  name?: string;
  email?: string;
  avatarUrl?: string;
}): Promise<{ email: string; name: string; avatarUrl?: string; firebaseUid?: string }> {
  const fbAuth = getFirebaseAuth();

  if (fbAuth) {
    if (!input.idToken) {
      throw Errors.unauthorized('Firebase ID token is required');
    }
    try {
      const decoded = await fbAuth.verifyIdToken(input.idToken, true);
      if (!decoded.email) {
        throw Errors.unauthorized('Verified Firebase account has no email');
      }
      return {
        email: decoded.email.toLowerCase(),
        name: decoded.name || decoded.email.split('@')[0] || 'Candidate',
        avatarUrl: decoded.picture,
        firebaseUid: decoded.uid,
      };
    } catch {
      throw Errors.unauthorized('Invalid or expired Firebase ID token');
    }
  }

  // Mock/Demo verification path when Firebase Admin is not configured
  if (!env.isDemoLoginAllowed()) {
    throw Errors.unauthorized('Firebase Auth is not configured on the server');
  }

  if (input.idToken?.startsWith('mock:')) {
    const [, emailPart, namePart] = input.idToken.split(':');
    const resolvedEmail = (
      emailPart ||
      input.email ||
      'demo.candidate@interviewiq.local'
    ).toLowerCase();
    return {
      email: resolvedEmail,
      name: namePart || input.name || 'Demo Candidate',
      avatarUrl: input.avatarUrl,
      firebaseUid: `mock_${crypto.createHash('sha256').update(resolvedEmail).digest('hex').slice(0, 16)}`,
    };
  }

  if (!input.email) {
    throw Errors.badRequest('Email or Firebase ID token is required');
  }

  return {
    email: input.email.toLowerCase(),
    name: input.name || input.email.split('@')[0] || 'Candidate',
    avatarUrl: input.avatarUrl,
    firebaseUid: `mock_${crypto.createHash('sha256').update(input.email.toLowerCase()).digest('hex').slice(0, 16)}`,
  };
}

function generateReferralCode(name: string): string {
  const prefix =
    name
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'IQPRO';
  return `${prefix}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export async function upsertUserFromOAuth(params: {
  email: string;
  name: string;
  avatarUrl?: string;
  firebaseUid?: string;
  authProvider: 'google' | 'email' | 'demo';
  roleOverride?: 'user' | 'admin';
  referralCode?: string;
}): Promise<{ user: IUser; isNew: boolean }> {
  const email = params.email.toLowerCase();
  let user = await User.findOne({ email, deletedAt: { $exists: false } });
  let isNew = false;

  if (!user) {
    isNew = true;
    const isSeedAdmin = email === env.SEED_ADMIN_EMAIL.toLowerCase();
    const role = params.roleOverride ?? (isSeedAdmin ? 'admin' : 'user');

    user = await User.create({
      name: params.name,
      email,
      avatarUrl: params.avatarUrl,
      firebaseUid: params.firebaseUid,
      authProvider: params.authProvider,
      role,
      credits: INITIAL_SIGNUP_CREDITS,
      referralCode: generateReferralCode(params.name),
      displayAlias: `Candidate-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      notifications: [
        {
          title: 'Welcome to InterviewIQ Pro!',
          message: `You received ${INITIAL_SIGNUP_CREDITS} free credits to start practicing right away.`,
          type: 'success',
          read: false,
          createdAt: new Date(),
        },
      ],
    });

    await CreditLedger.create({
      userId: user._id,
      delta: INITIAL_SIGNUP_CREDITS,
      balanceAfter: INITIAL_SIGNUP_CREDITS,
      reason: 'signup_bonus',
      refId: `signup:${String(user._id)}`,
      note: 'Welcome signup credits',
    });

    if (params.referralCode) {
      await applyReferralCode(String(user._id), params.referralCode).catch(() => {});
      user = (await User.findById(user._id)) ?? user;
    }
  } else {
    let dirty = false;
    if (params.avatarUrl && !user.avatarUrl) {
      user.avatarUrl = params.avatarUrl;
      dirty = true;
    }
    if (params.firebaseUid && !user.firebaseUid) {
      user.firebaseUid = params.firebaseUid;
      dirty = true;
    }
    if (dirty) await user.save();
  }

  return { user, isNew };
}

export async function registerEmailUser(params: {
  name: string;
  email: string;
  password: string;
  referralCode?: string;
}): Promise<IUser> {
  const email = params.email.toLowerCase();
  const existing = await User.findOne({ email, deletedAt: { $exists: false } });
  if (existing) {
    throw Errors.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(params.password, 10);
  const user = await User.create({
    name: params.name,
    email,
    passwordHash,
    authProvider: 'email',
    role: email === env.SEED_ADMIN_EMAIL.toLowerCase() ? 'admin' : 'user',
    credits: INITIAL_SIGNUP_CREDITS,
    referralCode: generateReferralCode(params.name),
    displayAlias: `Candidate-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
  });

  await CreditLedger.create({
    userId: user._id,
    delta: INITIAL_SIGNUP_CREDITS,
    balanceAfter: INITIAL_SIGNUP_CREDITS,
    reason: 'signup_bonus',
    refId: `signup:${String(user._id)}`,
    note: 'Welcome signup credits',
  });

  if (params.referralCode) {
    await applyReferralCode(String(user._id), params.referralCode).catch(() => {});
    return (await User.findById(user._id)) ?? user;
  }

  return user;
}

export async function verifyEmailLogin(email: string, password: string): Promise<IUser> {
  const user = await User.findOne({
    email: email.toLowerCase(),
    deletedAt: { $exists: false },
  }).select('+passwordHash');

  if (!user || !user.passwordHash) {
    throw Errors.unauthorized('Invalid email or password');
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    throw Errors.unauthorized('Invalid email or password');
  }
  return user;
}

export async function applyReferralCode(refereeUserId: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const referrer = await User.findOne({ referralCode: code, deletedAt: { $exists: false } });
  if (!referrer) {
    throw Errors.badRequest('Invalid referral code');
  }
  if (String(referrer._id) === refereeUserId) {
    throw Errors.badRequest('You cannot redeem your own referral code');
  }

  const existingReferral = await Referral.findOne({ refereeId: refereeUserId });
  if (existingReferral) {
    throw Errors.conflict('A referral bonus has already been claimed on this account');
  }

  const bonus = 50;
  await Referral.create({
    referrerId: referrer._id,
    refereeId: refereeUserId,
    referralCode: code,
    bonusCredits: bonus,
    status: 'awarded',
  });

  await User.updateOne({ _id: refereeUserId }, { $set: { referredBy: referrer._id } });

  await creditAccountIdempotent({
    userId: String(referrer._id),
    amount: bonus,
    reason: 'referral_bonus',
    refId: `ref_giver:${refereeUserId}`,
    note: `Referral bonus for inviting a new learner`,
  });

  const refereeRes = await creditAccountIdempotent({
    userId: refereeUserId,
    amount: bonus,
    reason: 'referral_bonus',
    refId: `ref_receiver:${refereeUserId}`,
    note: `Referral welcome bonus using code ${code}`,
  });

  return { bonusCredits: bonus, balanceAfter: refereeRes.balanceAfter };
}

export async function rotateRefreshToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw Errors.unauthorized('Invalid refresh token');
  }

  // Reuse detection: if token was already revoked, revoke entire token family!
  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
    );
    throw Errors.unauthorized('Refresh token reuse detected; session family revoked');
  }

  if (stored.expiresAt.getTime() < Date.now()) {
    throw Errors.unauthorized('Refresh token expired');
  }

  const user = await User.findOne({ _id: stored.userId, deletedAt: { $exists: false } });
  if (!user) {
    throw Errors.unauthorized('Account not found');
  }

  stored.revokedAt = new Date();
  await stored.save();

  return { user, familyId: stored.familyId };
}

export function serializeUser(user: IUser) {
  return {
    id: String(user._id),
    _id: String(user._id),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    authProvider: user.authProvider,
    role: user.role,
    credits: user.credits,
    streakCount: user.streakCount,
    lastPracticeDate: user.lastPracticeDate,
    leaderboardOptIn: user.leaderboardOptIn,
    displayAlias: user.displayAlias,
    preferredPersona: user.preferredPersona,
    preferredVoice: user.preferredVoice,
    referralCode: user.referralCode,
    notifications: user.notifications ?? [],
    createdAt: user.createdAt,
  };
}
