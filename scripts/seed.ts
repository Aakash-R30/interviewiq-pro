import {
  computeBaselineQuestionScore,
  computeFinalScore,
  getReadinessBand,
  INITIAL_SIGNUP_CREDITS,
  PROMPT_VERSION,
} from '@interviewiq/shared';
import { connectDatabase, disconnectDatabase } from '../apps/api/src/config/db.js';
import { env } from '../apps/api/src/config/env.js';
import { ensureSettingsSeeded } from '../apps/api/src/services/settingsService.js';
import { ensureBadgesSeeded } from '../apps/api/src/services/gamificationService.js';
import { ensureKnowledgeSeeded } from '../apps/api/src/ai/ragService.js';
import { User } from '../apps/api/src/models/User.js';
import { CreditLedger } from '../apps/api/src/models/CreditLedger.js';
import { Interview } from '../apps/api/src/models/Interview.js';
import { PromoCode } from '../apps/api/src/models/PromoCode.js';
import { UserBadge } from '../apps/api/src/models/Badge.js';

async function runSeed() {
  await connectDatabase();
  await Promise.all([ensureSettingsSeeded(), ensureBadgesSeeded(), ensureKnowledgeSeeded()]);

  let adminUser = await User.findOne({ email: env.SEED_ADMIN_EMAIL.toLowerCase() });
  if (!adminUser) {
    adminUser = await User.create({
      name: 'InterviewIQ Admin',
      email: env.SEED_ADMIN_EMAIL.toLowerCase(),
      authProvider: 'demo',
      role: 'admin',
      credits: 1000,
      streakCount: 5,
      leaderboardOptIn: true,
      displayAlias: 'AdminMentor',
      referralCode: 'ADMINPRO',
    });
    await CreditLedger.create({
      userId: adminUser._id,
      delta: 1000,
      balanceAfter: 1000,
      reason: 'signup_bonus',
      refId: `seed_admin:${String(adminUser._id)}`,
      note: 'Seeded administrator account',
    });
  }

  let demoUser = await User.findOne({ email: 'demo.candidate@interviewiq.local' });
  if (!demoUser) {
    demoUser = await User.create({
      name: 'Aarav Patel',
      email: 'demo.candidate@interviewiq.local',
      authProvider: 'demo',
      role: 'user',
      credits: INITIAL_SIGNUP_CREDITS,
      streakCount: 3,
      lastPracticeDate: new Date(),
      leaderboardOptIn: true,
      displayAlias: 'StackBuilder-01',
      referralCode: 'AARAV50',
    });
    await CreditLedger.create({
      userId: demoUser._id,
      delta: INITIAL_SIGNUP_CREDITS,
      balanceAfter: INITIAL_SIGNUP_CREDITS,
      reason: 'signup_bonus',
      refId: `seed_demo:${String(demoUser._id)}`,
      note: 'Welcome signup credits',
    });
  }

  await PromoCode.updateOne(
    { code: 'LAUNCH50' },
    {
      $setOnInsert: {
        code: 'LAUNCH50',
        type: 'bonus_credits',
        value: 50,
        maxUses: 500,
        isActive: true,
        createdBy: adminUser._id,
      },
    },
    { upsert: true },
  );

  const existingSamples = await Interview.countDocuments({ userId: demoUser._id });
  if (existingSamples === 0) {
    const sampleScores = [
      computeBaselineQuestionScore(8, 8, 8),
      computeBaselineQuestionScore(8, 7, 9),
      computeBaselineQuestionScore(7, 8, 8),
      computeBaselineQuestionScore(8, 8, 7),
      computeBaselineQuestionScore(9, 8, 8),
    ];
    const finalScore = computeFinalScore(sampleScores);

    await Interview.create({
      userId: demoUser._id,
      role: 'Full-Stack Engineer',
      experience: '2 years',
      mode: 'technical',
      companyStyle: 'product',
      difficulty: 'progressive',
      questionCount: 5,
      persona: 'female',
      voiceLang: 'en-US',
      speakingRate: 1.0,
      promptVersion: PROMPT_VERSION,
      status: 'completed',
      currentQuestionIndex: 5,
      finalScore,
      weightedFinalScore: finalScore,
      readinessBand: getReadinessBand(finalScore),
      creditCost: 50,
      questions: [
        {
          index: 0,
          question:
            'How do you structure validation and error handling in Express TypeScript APIs?',
          questionHash: 'seed-q1',
          difficulty: 'easy',
          timeLimit: 60,
          topic: 'web',
          isFollowUp: false,
          timeTaken: 42,
          answer:
            'I validate incoming payloads at the boundary with Zod schemas and forward typed operational AppError instances to a centralized error middleware with Pino request IDs.',
          speechMetrics: {
            wordCount: 25,
            wpm: 132,
            fillerCount: 0,
            fillerWords: [],
            pauseCount: 1,
            durationSec: 42,
          },
          score: sampleScores[0]!,
          weightedScore: 8.2,
          confidence: 8,
          communication: 8,
          correctness: 8,
          relevance: 9,
          structure: 8,
          depth: 8,
          conciseness: 8,
          feedback:
            'Crisp, structured answer highlighting schema validation and centralized error handling.',
          strengths: ['Clear boundary validation pattern', 'Mentioned observability correlation'],
          improvements: ['Cite rate limiting and payload size caps'],
          idealAnswerOutline:
            'Use Zod validation, centralized error handler, safe error codes, and structured logging.',
          missedPoints: [],
          nextStepTip: 'Mention how 4xx operational errors differ from 5xx unhandled faults.',
          ragReferences: [],
        },
        {
          index: 1,
          question: 'Explain ACID isolation levels and how MVCC avoids read-write lock contention.',
          questionHash: 'seed-q2',
          difficulty: 'medium',
          timeLimit: 90,
          topic: 'dbms',
          isFollowUp: false,
          timeTaken: 58,
          answer:
            'ACID guarantees atomicity, consistency, isolation, and durability via WAL. MVCC stores row version snapshots so readers never block writers under Read Committed or Repeatable Read.',
          speechMetrics: {
            wordCount: 27,
            wpm: 126,
            fillerCount: 1,
            fillerWords: ['like (1)'],
            pauseCount: 1,
            durationSec: 58,
          },
          score: sampleScores[1]!,
          weightedScore: 8.3,
          confidence: 8,
          communication: 7,
          correctness: 9,
          relevance: 9,
          structure: 8,
          depth: 8,
          conciseness: 8,
          feedback: 'Strong command of MVCC and WAL durability concepts.',
          strengths: ['Accurate WAL and snapshot explanation'],
          improvements: ['Contrast Repeatable Read vs Serializable phantom reads'],
          idealAnswerOutline:
            'Cover WAL, snapshot isolation, and dirty/non-repeatable/phantom read anomalies.',
          missedPoints: ['Phantom read mitigation'],
          nextStepTip: 'Give a concrete example of write skew or phantom reads.',
          ragReferences: [],
        },
      ],
    });

    await UserBadge.updateOne(
      { userId: demoUser._id, badgeSlug: 'first_interview' },
      { $setOnInsert: { userId: demoUser._id, badgeSlug: 'first_interview' } },
      { upsert: true },
    );
    await UserBadge.updateOne(
      { userId: demoUser._id, badgeSlug: 'high_scorer' },
      { $setOnInsert: { userId: demoUser._id, badgeSlug: 'high_scorer' } },
      { upsert: true },
    );
  }

  console.log(
    'Seed complete: admin, demo user, promo LAUNCH50, RAG corpus, badges, and sample interview ready.',
  );
  await disconnectDatabase();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
