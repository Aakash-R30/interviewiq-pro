import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { BADGE_DEFINITIONS, updateProfileSchema } from '@interviewiq/shared';
import { User } from '../models/User.js';
import { Interview } from '../models/Interview.js';
import { CreditLedger } from '../models/CreditLedger.js';
import { Payment } from '../models/Payment.js';
import { UserBadge } from '../models/Badge.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { applyReferralCode, serializeUser } from '../services/authService.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { clearSessionCookies } from '../middleware/auth.js';
import { Errors } from '../utils/errors.js';

export async function getCurrentUserController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const user = await User.findOne({ _id: req.authUser.userId, deletedAt: { $exists: false } });
  if (!user) throw Errors.unauthorized();

  const csrfToken = issueCsrfToken(req, res);
  res.status(200).json({
    user: serializeUser(user),
    csrfToken,
  });
}

export async function updateProfileController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const updates = updateProfileSchema.parse(req.body);
  const user = await User.findOneAndUpdate(
    { _id: req.authUser.userId, deletedAt: { $exists: false } },
    { $set: updates },
    { returnDocument: 'after' },
  );
  if (!user) throw Errors.notFound('User not found');

  res.status(200).json({ user: serializeUser(user) });
}

export async function exportUserDataController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const user = await User.findById(req.authUser.userId).lean();
  if (!user) throw Errors.notFound('User not found');

  const [interviews, ledger, payments, badges] = await Promise.all([
    Interview.find({ userId: req.authUser.userId }).sort({ createdAt: -1 }).lean(),
    CreditLedger.find({ userId: req.authUser.userId }).sort({ createdAt: -1 }).lean(),
    Payment.find({ userId: req.authUser.userId }).sort({ createdAt: -1 }).lean(),
    UserBadge.find({ userId: req.authUser.userId }).lean(),
  ]);

  res.setHeader('Content-Disposition', 'attachment; filename="interviewiq-data-export.json"');
  res.status(200).json({
    exportedAt: new Date().toISOString(),
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      credits: user.credits,
      streakCount: user.streakCount,
      createdAt: user.createdAt,
    },
    interviews,
    creditLedger: ledger,
    payments,
    badges,
  });
}

export async function deleteAccountController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const anonymizedEmail = `deleted_${crypto.randomBytes(6).toString('hex')}@deleted.interviewiq.local`;
  await Promise.all([
    User.updateOne(
      { _id: req.authUser.userId },
      {
        $set: {
          name: 'Deleted User',
          email: anonymizedEmail,
          avatarUrl: undefined,
          firebaseUid: undefined,
          passwordHash: undefined,
          leaderboardOptIn: false,
          deletedAt: new Date(),
        },
      },
    ),
    Interview.deleteMany({ userId: req.authUser.userId }),
    RefreshToken.updateMany({ userId: req.authUser.userId }, { $set: { revokedAt: new Date() } }),
  ]);

  clearSessionCookies(res);
  res.status(200).json({ message: 'Account and interview data permanently deleted' });
}

export async function getDashboardController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const [user, completedInterviews, allCount, userBadges] = await Promise.all([
    User.findById(req.authUser.userId).lean(),
    Interview.find({ userId: req.authUser.userId, status: 'completed' })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    Interview.countDocuments({ userId: req.authUser.userId }),
    UserBadge.find({ userId: req.authUser.userId }).lean(),
  ]);

  if (!user) throw Errors.unauthorized();

  const totalCompleted = completedInterviews.length;
  const averageScore =
    totalCompleted > 0
      ? Math.round(
          (completedInterviews.reduce((acc, item) => acc + (item.finalScore || 0), 0) /
            totalCompleted) *
            10,
        ) / 10
      : 0;

  // Topic averages to identify strengths & weak topics
  const topicTotals = new Map<string, { sum: number; count: number }>();
  for (const session of completedInterviews) {
    for (const q of session.questions) {
      const topic = q.topic || session.mode;
      const entry = topicTotals.get(topic) ?? { sum: 0, count: 0 };
      entry.sum += q.score ?? 0;
      entry.count += 1;
      topicTotals.set(topic, entry);
    }
  }

  const topicBreakdown = Array.from(topicTotals.entries()).map(([topic, { sum, count }]) => ({
    topic,
    avgScore: Math.round((sum / count) * 10) / 10,
    questionsAnswered: count,
  }));
  topicBreakdown.sort((a, b) => a.avgScore - b.avgScore);

  const recommendedTopics = topicBreakdown
    .filter((t) => t.avgScore < 7.5)
    .slice(0, 3)
    .map((t) => t.topic);

  const scoreTrend = completedInterviews
    .slice(0, 10)
    .reverse()
    .map((s) => ({
      id: String(s._id),
      date: s.createdAt,
      role: s.role,
      mode: s.mode,
      score: s.finalScore,
    }));

  const earnedSlugs = new Set(userBadges.map((b) => b.badgeSlug));
  const badges = BADGE_DEFINITIONS.map((b) => ({
    ...b,
    earned: earnedSlugs.has(b.slug),
    awardedAt: userBadges.find((ub) => ub.badgeSlug === b.slug)?.awardedAt ?? null,
  }));

  res.status(200).json({
    credits: user.credits,
    streakCount: user.streakCount,
    totalSessions: allCount,
    completedSessions: totalCompleted,
    averageScore,
    scoreTrend,
    topicBreakdown,
    recommendedTopics:
      recommendedTopics.length > 0 ? recommendedTopics : ['system_design', 'dsa', 'behavioral'],
    badges,
    recentSessions: completedInterviews.slice(0, 5).map((s) => ({
      id: String(s._id),
      role: s.role,
      mode: s.mode,
      finalScore: s.finalScore,
      readinessBand: s.readinessBand,
      createdAt: s.createdAt,
    })),
  });
}

export async function getLedgerController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const entries = await CreditLedger.find({ userId: req.authUser.userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({ entries });
}

export async function getBadgesController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const earned = await UserBadge.find({ userId: req.authUser.userId }).lean();
  const earnedMap = new Map(earned.map((b) => [b.badgeSlug, b.awardedAt]));
  res.status(200).json({
    badges: BADGE_DEFINITIONS.map((b) => ({
      ...b,
      earned: earnedMap.has(b.slug),
      awardedAt: earnedMap.get(b.slug) ?? null,
    })),
  });
}

export async function markNotificationsReadController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  await User.updateOne({ _id: req.authUser.userId }, { $set: { 'notifications.$[].read': true } });
  res.status(200).json({ ok: true });
}

export async function applyReferralController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  if (!code.trim()) {
    throw Errors.badRequest('Referral code is required');
  }
  const result = await applyReferralCode(req.authUser.userId, code);
  res.status(200).json(result);
}

export async function getLeaderboardController(_req: Request, res: Response): Promise<void> {
  const optedInUsers = await User.find({
    leaderboardOptIn: true,
    deletedAt: { $exists: false },
  })
    .select('_id displayAlias streakCount')
    .lean();

  if (optedInUsers.length === 0) {
    res.status(200).json({ entries: [] });
    return;
  }

  const userIds = optedInUsers.map((u) => u._id);
  const stats = await Interview.aggregate<{
    _id: string;
    avgScore: number;
    sessionsCount: number;
  }>([
    { $match: { userId: { $in: userIds }, status: 'completed' } },
    {
      $group: {
        _id: { $toString: '$userId' },
        avgScore: { $avg: '$finalScore' },
        sessionsCount: { $sum: 1 },
      },
    },
  ]);

  const statMap = new Map(stats.map((s) => [s._id, s]));
  const entries = optedInUsers
    .map((u) => {
      const st = statMap.get(String(u._id));
      return {
        alias: u.displayAlias || 'Anonymous Candidate',
        streakCount: u.streakCount,
        sessionsCount: st?.sessionsCount ?? 0,
        avgScore: st ? Math.round(st.avgScore * 10) / 10 : 0,
      };
    })
    .filter((e) => e.sessionsCount > 0)
    .sort((a, b) => b.avgScore - a.avgScore || b.sessionsCount - a.sessionsCount)
    .slice(0, 25);

  res.status(200).json({ entries });
}
