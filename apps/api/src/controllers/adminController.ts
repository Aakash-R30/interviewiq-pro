import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import {
  adminCreatePromoSchema,
  adminCreditAdjustmentSchema,
  adminSettingsUpdateSchema,
  knowledgeChunkInputSchema,
} from '@interviewiq/shared';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Interview } from '../models/Interview.js';
import { Payment } from '../models/Payment.js';
import { PromoCode } from '../models/PromoCode.js';
import { KnowledgeChunk } from '../models/KnowledgeChunk.js';
import { AuditLog } from '../models/AuditLog.js';
import { LlmUsageLog } from '../models/LlmUsageLog.js';
import { adjustCreditsAdmin } from '../services/creditService.js';
import { getPlatformSettings, updatePlatformSettings } from '../services/settingsService.js';
import { computeDeterministicEmbedding, generateEmbedding } from '../ai/ragService.js';
import { Errors } from '../utils/errors.js';
import { hashForLog } from '../config/logger.js';

async function recordAdminAudit(
  req: Request,
  action: string,
  targetType: string,
  targetId: string,
  metadata?: Record<string, unknown>,
) {
  if (!req.authUser) return;
  await AuditLog.create({
    actorId: req.authUser.userId,
    actorRole: req.authUser.role,
    action,
    targetType,
    targetId,
    metadata,
    ipHash: req.ip ? hashForLog(req.ip) : undefined,
  });
}

export async function adminOverviewController(_req: Request, res: Response): Promise<void> {
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    totalInterviews,
    completedInterviews,
    dauUsers,
    revenueAgg,
    llmAgg,
    sessionsPerDay,
  ] = await Promise.all([
    User.countDocuments({ deletedAt: { $exists: false } }),
    Interview.countDocuments(),
    Interview.countDocuments({ status: 'completed' }),
    Interview.distinct('userId', { createdAt: { $gte: since24h } }),
    Payment.aggregate<{ totalInr: number; count: number }>([
      { $match: { status: 'paid' } },
      { $group: { _id: null, totalInr: { $sum: '$amountInr' }, count: { $sum: 1 } } },
    ]),
    LlmUsageLog.aggregate<{
      totalCalls: number;
      totalTokens: number;
      totalCostUsd: number;
      failedCalls: number;
    }>([
      { $match: { createdAt: { $gte: since30d } } },
      {
        $group: {
          _id: null,
          totalCalls: { $sum: 1 },
          totalTokens: { $sum: '$totalTokens' },
          totalCostUsd: { $sum: '$estimatedCostUsd' },
          failedCalls: { $sum: { $cond: ['$success', 0, 1] } },
        },
      },
    ]),
    Interview.aggregate<{ _id: string; count: number }>([
      { $match: { createdAt: { $gte: since30d } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const llmStats = llmAgg[0] ?? {
    totalCalls: 0,
    totalTokens: 0,
    totalCostUsd: 0,
    failedCalls: 0,
  };
  const revStats = revenueAgg[0] ?? { totalInr: 0, count: 0 };

  res.status(200).json({
    totalUsers,
    dau24h: dauUsers.length,
    totalInterviews,
    completedInterviews,
    totalRevenueInr: revStats.totalInr,
    paidOrdersCount: revStats.count,
    llmUsage: {
      ...llmStats,
      avgCostPerSessionUsd:
        totalInterviews > 0
          ? Math.round((llmStats.totalCostUsd / totalInterviews) * 100000) / 100000
          : 0,
      errorRatePct:
        llmStats.totalCalls > 0
          ? Math.round((llmStats.failedCalls / llmStats.totalCalls) * 1000) / 10
          : 0,
    },
    sessionsPerDay: sessionsPerDay.map((d) => ({ date: d._id, count: d.count })),
  });
}

export async function adminListUsersController(req: Request, res: Response): Promise<void> {
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const filter: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }
  const users = await User.find(filter)
    .select('name email role credits streakCount authProvider createdAt')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({ users });
}

export async function adminAdjustCreditsController(req: Request, res: Response): Promise<void> {
  const input = adminCreditAdjustmentSchema.parse(req.body);
  const targetUserId = String(req.params.id);
  const refId = `admin:${Date.now()}:${crypto.randomBytes(3).toString('hex')}`;

  const result = await adjustCreditsAdmin({
    userId: targetUserId,
    delta: input.delta,
    refId,
    note: input.reason,
  });

  await recordAdminAudit(req, 'CREDIT_ADJUST', 'User', targetUserId, {
    delta: input.delta,
    reason: input.reason,
    balanceAfter: result.balanceAfter,
  });

  res.status(200).json({ balanceAfter: result.balanceAfter });
}

const roleUpdateSchema = z.object({ role: z.enum(['user', 'admin']) });

export async function adminUpdateRoleController(req: Request, res: Response): Promise<void> {
  const { role } = roleUpdateSchema.parse(req.body);
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { role } },
    { returnDocument: 'after' },
  ).select('name email role credits');
  if (!user) throw Errors.notFound('User not found');

  await recordAdminAudit(req, 'ROLE_CHANGE', 'User', String(req.params.id), { role });
  res.status(200).json({ user });
}

export async function adminListPaymentsController(_req: Request, res: Response): Promise<void> {
  const payments = await Payment.find()
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({ payments });
}

export async function adminMarkRefundController(req: Request, res: Response): Promise<void> {
  const payment = await Payment.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'refunded' } },
    { returnDocument: 'after' },
  );
  if (!payment) throw Errors.notFound('Payment not found');
  await recordAdminAudit(req, 'PAYMENT_REFUND_MARK', 'Payment', String(payment._id), {
    orderId: payment.razorpayOrderId,
  });
  res.status(200).json({ payment });
}

export async function adminGetSettingsController(_req: Request, res: Response): Promise<void> {
  const settings = await getPlatformSettings();
  res.status(200).json(settings);
}

export async function adminUpdateSettingsController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = adminSettingsUpdateSchema.parse(req.body);
  const updated = await updatePlatformSettings(input, req.authUser.userId);
  await recordAdminAudit(req, 'SETTING_UPDATE', 'Setting', 'platform', {
    keys: Object.keys(input),
  });
  res.status(200).json(updated);
}

export async function adminListKnowledgeController(_req: Request, res: Response): Promise<void> {
  const chunks = await KnowledgeChunk.find()
    .select('-embedding')
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({ chunks });
}

export async function adminUpsertKnowledgeController(req: Request, res: Response): Promise<void> {
  const input = knowledgeChunkInputSchema.parse(req.body);
  const embedding = await generateEmbedding(
    `${input.title} ${input.tags.join(' ')} ${input.content} ${input.keyPoints.join(' ')}`,
  );
  const chunk = await KnowledgeChunk.create({
    ...input,
    embedding,
    isActive: true,
  });
  await recordAdminAudit(req, 'KB_UPSERT', 'KnowledgeChunk', String(chunk._id), {
    title: chunk.title,
    topic: chunk.topic,
  });
  res.status(201).json({ chunk });
}

export async function adminDeleteKnowledgeController(req: Request, res: Response): Promise<void> {
  const deleted = await KnowledgeChunk.findByIdAndDelete(req.params.id);
  if (!deleted) throw Errors.notFound('Knowledge chunk not found');
  await recordAdminAudit(req, 'KB_DELETE', 'KnowledgeChunk', String(req.params.id));
  res.status(200).json({ deleted: true });
}

export async function adminReembedKnowledgeController(req: Request, res: Response): Promise<void> {
  const chunks = await KnowledgeChunk.find();
  for (const chunk of chunks) {
    chunk.embedding = computeDeterministicEmbedding(
      `${chunk.title} ${chunk.tags.join(' ')} ${chunk.content} ${chunk.keyPoints.join(' ')}`,
    );
    await chunk.save();
  }
  await recordAdminAudit(req, 'KB_REEMBED', 'KnowledgeChunk', 'all', { count: chunks.length });
  res.status(200).json({ reembeddedCount: chunks.length });
}

export async function adminListPromosController(_req: Request, res: Response): Promise<void> {
  const promos = await PromoCode.find().sort({ createdAt: -1 }).limit(100).lean();
  res.status(200).json({ promos });
}

export async function adminCreatePromoController(req: Request, res: Response): Promise<void> {
  const input = adminCreatePromoSchema.parse(req.body);
  const promo = await PromoCode.create({
    ...input,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
    createdBy: req.authUser?.userId,
  });
  await recordAdminAudit(req, 'PROMO_CREATE', 'PromoCode', promo.code);
  res.status(201).json({ promo });
}

export async function adminListAuditLogsController(_req: Request, res: Response): Promise<void> {
  const logs = await AuditLog.find()
    .populate('actorId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({ logs });
}

export async function adminLlmUsageController(_req: Request, res: Response): Promise<void> {
  const byTask = await LlmUsageLog.aggregate([
    {
      $group: {
        _id: '$task',
        calls: { $sum: 1 },
        totalTokens: { $sum: '$totalTokens' },
        totalCostUsd: { $sum: '$estimatedCostUsd' },
        avgLatencyMs: { $avg: '$latencyMs' },
      },
    },
    { $sort: { calls: -1 } },
  ]);

  const recent = await LlmUsageLog.find().sort({ createdAt: -1 }).limit(50).lean();
  res.status(200).json({ byTask, recent });
}
