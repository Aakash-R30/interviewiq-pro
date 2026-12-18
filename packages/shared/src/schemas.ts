import { z } from 'zod';
import {
  CODING_LANGUAGES,
  COMPANY_STYLES,
  DIFFICULTIES,
  INTERVIEWER_PERSONAS,
  INTERVIEW_MODES,
  KNOWLEDGE_TOPICS,
  QUESTION_DIFFICULTIES,
  VOICE_LANGUAGES,
} from './constants.js';

export const resumeProfileSchema = z.object({
  name: z.string().trim().max(120).optional().default('Candidate'),
  role: z.string().trim().min(1).max(120).default('Software Engineer'),
  experience: z.string().trim().min(1).max(80).default('0-2 years'),
  education: z.array(z.string().trim().max(240)).default([]),
  projects: z
    .array(
      z.union([
        z.string().trim().max(300),
        z.object({
          name: z.string().trim().max(150),
          description: z.string().trim().max(500).optional().default(''),
          tech: z.array(z.string().trim().max(60)).optional().default([]),
        }),
      ]),
    )
    .default([]),
  skills: z.array(z.string().trim().max(80)).default([]),
  skillCategories: z
    .record(z.string(), z.array(z.string().trim().max(80)))
    .optional()
    .default({}),
  certifications: z.array(z.string().trim().max(200)).optional().default([]),
  links: z.array(z.string().trim().max(300)).optional().default([]),
});
export type ResumeProfile = z.infer<typeof resumeProfileSchema>;

export const atsScoreSchema = z.object({
  overallScore: z.number().min(0).max(100),
  breakdown: z.object({
    keywords: z.number().min(0).max(100),
    structure: z.number().min(0).max(100),
    impactVerbs: z.number().min(0).max(100),
    quantifiedAchievements: z.number().min(0).max(100),
    length: z.number().min(0).max(100),
  }),
  suggestions: z.array(z.string().trim().max(300)).min(1).max(10),
  detectedHighlights: z.array(z.string().trim().max(200)).default([]),
});
export type AtsScoreReport = z.infer<typeof atsScoreSchema>;

export const jdMatchSchema = z.object({
  matchPercentage: z.number().min(0).max(100),
  matchedSkills: z.array(z.string().trim().max(80)).default([]),
  missingSkills: z.array(z.string().trim().max(80)).default([]),
  niceToHave: z.array(z.string().trim().max(80)).default([]),
  tailoredAdvice: z.array(z.string().trim().max(300)).default([]),
  suggestedFocusTopics: z.array(z.string().trim().max(100)).default([]),
});
export type JdMatchReport = z.infer<typeof jdMatchSchema>;

export const googleAuthSchema = z.object({
  idToken: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().optional(),
  avatarUrl: z.string().url().optional(),
});

export const registerAuthSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  referralCode: z.string().trim().max(32).optional(),
});

export const loginAuthSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const demoAuthSchema = z.object({
  role: z.enum(['user', 'admin']).optional().default('user'),
  email: z.string().trim().email().optional(),
  name: z.string().trim().min(2).max(80).optional(),
});

export const generateQuestionsRequestSchema = z.object({
  role: z.string().trim().min(2).max(120),
  experience: z.string().trim().min(1).max(80),
  mode: z.enum(INTERVIEW_MODES).default('technical'),
  companyStyle: z.enum(COMPANY_STYLES).optional().default('general'),
  difficulty: z.enum(DIFFICULTIES).optional().default('progressive'),
  questionCount: z.coerce.number().int().min(1).max(10).optional().default(5),
  persona: z.enum(INTERVIEWER_PERSONAS).optional().default('female'),
  voiceLang: z.enum(VOICE_LANGUAGES).optional().default('en-US'),
  speakingRate: z.coerce.number().min(0.75).max(1.35).optional().default(1.0),
  resumeText: z.string().max(30000).optional(),
  resumeProfile: resumeProfileSchema.optional(),
  jobDescription: z.string().max(15000).optional(),
  enableFollowUps: z.boolean().optional().default(true),
});
export type GenerateQuestionsRequest = z.infer<typeof generateQuestionsRequestSchema>;

export const codingTestCaseSchema = z.object({
  input: z.string(),
  expectedOutput: z.string(),
  isHidden: z.boolean().optional().default(false),
});

export const generatedQuestionSchema = z.object({
  question: z.string().trim().min(8).max(600),
  difficulty: z.enum(QUESTION_DIFFICULTIES),
  timeLimit: z.number().int().min(30).max(900),
  topic: z.string().trim().max(80).optional().default('general'),
  starterCode: z.partialRecord(z.enum(CODING_LANGUAGES), z.string()).optional(),
  testCases: z.array(codingTestCaseSchema).optional(),
});

export const generatedQuestionsLlmOutputSchema = z.object({
  questions: z.array(generatedQuestionSchema).min(1).max(10),
});

export const speechMetricsSchema = z.object({
  wordCount: z.number().int().min(0).default(0),
  wpm: z.number().min(0).default(0),
  fillerCount: z.number().int().min(0).default(0),
  fillerWords: z.array(z.string()).default([]),
  pauseCount: z.number().int().min(0).default(0),
  durationSec: z.number().min(0).default(0),
});

export const submitAnswerRequestSchema = z.object({
  interviewId: z.string().min(1),
  questionIndex: z.coerce.number().int().min(0).max(25),
  answer: z.string().max(20000).default(''),
  timeTaken: z.coerce.number().min(0).max(3600).optional(),
  speechMetrics: speechMetricsSchema.optional(),
  codeSubmission: z
    .object({
      language: z.enum(CODING_LANGUAGES),
      code: z.string().max(40000),
    })
    .optional(),
  requestFollowUp: z.boolean().optional().default(false),
});

export const llmEvaluationOutputSchema = z.object({
  confidence: z.number().min(0).max(10),
  communication: z.number().min(0).max(10),
  correctness: z.number().min(0).max(10),
  relevance: z.number().min(0).max(10).default(7),
  structure: z.number().min(0).max(10).default(7),
  depth: z.number().min(0).max(10).default(7),
  conciseness: z.number().min(0).max(10).default(7),
  feedback: z.string().trim().min(5).max(1500),
  strengths: z.array(z.string().trim().max(240)).min(1).max(5).default([]),
  improvements: z.array(z.string().trim().max(240)).min(1).max(5).default([]),
  idealAnswerOutline: z.string().trim().max(1500).default(''),
  missedPoints: z.array(z.string().trim().max(240)).max(6).default([]),
  nextStepTip: z.string().trim().max(240).default(''),
});
export type LlmEvaluationOutput = z.infer<typeof llmEvaluationOutputSchema>;

export const followUpLlmOutputSchema = z.object({
  shouldAskFollowUp: z.boolean(),
  followUpQuestion: z.string().trim().max(400).optional().default(''),
  reason: z.string().trim().max(240).optional().default(''),
});

export const finishInterviewRequestSchema = z.object({
  interviewId: z.string().min(1),
});

export const coachChatRequestSchema = z.object({
  questionIndex: z.coerce.number().int().min(0).max(25).optional(),
  message: z.string().trim().min(1).max(2000),
});

export const rewriteAnswerRequestSchema = z.object({
  questionIndex: z.coerce.number().int().min(0).max(25),
  tone: z.enum(['concise', 'executive', 'star']).optional().default('star'),
});

export const codeExecuteRequestSchema = z.object({
  interviewId: z.string().min(1).optional(),
  questionIndex: z.coerce.number().int().min(0).max(25).optional(),
  language: z.enum(CODING_LANGUAGES),
  code: z.string().min(1).max(40000),
  stdin: z.string().max(10000).optional().default(''),
  testCases: z.array(codingTestCaseSchema).max(15).optional(),
});

export const paymentOrderRequestSchema = z.object({
  planId: z.string().trim().min(1).max(50),
  promoCode: z.string().trim().max(40).optional(),
});

export const paymentVerifyRequestSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const promoRedeemRequestSchema = z.object({
  code: z.string().trim().min(2).max(40).toUpperCase(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  preferredPersona: z.enum(INTERVIEWER_PERSONAS).optional(),
  preferredVoice: z.enum(VOICE_LANGUAGES).optional(),
  leaderboardOptIn: z.boolean().optional(),
  displayAlias: z.string().trim().min(2).max(40).optional(),
});

export const studyPlanRequestSchema = z.object({
  targetRole: z.string().trim().min(2).max(120).optional().default('Software Engineer'),
  weakTopics: z.array(z.string().trim().max(80)).max(10).optional().default([]),
});

export const knowledgeChunkInputSchema = z.object({
  title: z.string().trim().min(3).max(180),
  topic: z.enum(KNOWLEDGE_TOPICS),
  tags: z.array(z.string().trim().max(40)).max(12).default([]),
  content: z.string().trim().min(20).max(8000),
  keyPoints: z.array(z.string().trim().max(240)).min(1).max(10),
  source: z.string().trim().max(200).optional().default('InterviewIQ Curated Corpus'),
});

export const adminCreditAdjustmentSchema = z.object({
  delta: z.coerce
    .number()
    .int()
    .min(-10000)
    .max(50000)
    .refine((n) => n !== 0),
  reason: z.string().trim().min(3).max(200),
});

export const adminCreatePromoSchema = z.object({
  code: z.string().trim().min(3).max(32).toUpperCase(),
  type: z.enum(['bonus_credits', 'discount_pct']),
  value: z.coerce.number().int().min(1).max(5000),
  maxUses: z.coerce.number().int().min(1).max(100000).default(100),
  expiresAt: z.string().datetime().optional(),
});

export const adminSettingsUpdateSchema = z.object({
  pricingPlans: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        amountInr: z.number().min(0),
        credits: z.number().int().min(0),
        popular: z.boolean().default(false),
        badge: z.string().optional(),
        description: z.string().default(''),
        features: z.array(z.string()).default([]),
      }),
    )
    .optional(),
  creditCosts: z
    .partialRecord(z.enum(INTERVIEW_MODES), z.number().int().min(10).max(500))
    .optional(),
  featureFlags: z
    .object({
      enableCodingRound: z.boolean(),
      enableFollowUps: z.boolean(),
      enableCoachChat: z.boolean(),
      enableOcrFallback: z.boolean(),
      enableLeaderboard: z.boolean(),
    })
    .optional(),
});

export const jdMatchRequestSchema = z.object({
  resumeText: z.string().trim().min(20).max(30000),
  jobDescription: z.string().trim().min(20).max(15000),
});

export const atsRequestSchema = z.object({
  resumeText: z.string().trim().min(20).max(30000),
  targetRole: z.string().trim().max(120).optional(),
});
