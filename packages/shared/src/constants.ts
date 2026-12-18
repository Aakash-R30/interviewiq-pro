export const INTERVIEW_MODES = [
  'technical',
  'hr',
  'behavioral',
  'system_design',
  'coding',
  'mixed',
] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const COMPANY_STYLES = ['general', 'product', 'service', 'startup'] as const;
export type CompanyStyle = (typeof COMPANY_STYLES)[number];

export const DIFFICULTIES = ['easy', 'medium', 'hard', 'progressive'] as const;
export type DifficultyLevel = (typeof DIFFICULTIES)[number];

export const QUESTION_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export const INTERVIEWER_PERSONAS = ['male', 'female', 'neutral'] as const;
export type InterviewerPersona = (typeof INTERVIEWER_PERSONAS)[number];

export const VOICE_LANGUAGES = ['en-US', 'en-IN', 'en-GB'] as const;
export type VoiceLanguage = (typeof VOICE_LANGUAGES)[number];

export const CODING_LANGUAGES = ['javascript', 'python', 'java', 'cpp'] as const;
export type CodingLanguage = (typeof CODING_LANGUAGES)[number];

export const KNOWLEDGE_TOPICS = [
  'dsa',
  'dbms',
  'os',
  'cn',
  'oop',
  'system_design',
  'web',
  'ml',
  'hr',
  'behavioral',
] as const;
export type KnowledgeTopic = (typeof KNOWLEDGE_TOPICS)[number];

export const INITIAL_SIGNUP_CREDITS = 100;
export const BASELINE_QUESTION_COUNT = 5;
export const MAX_FOLLOW_UPS_PER_SESSION = 2;
export const PROMPT_VERSION = '2026.12.1';

export const DEFAULT_QUESTION_TIMINGS_SEC = [60, 60, 90, 90, 120] as const;
export const DEFAULT_QUESTION_DIFFICULTIES: readonly QuestionDifficulty[] = [
  'easy',
  'easy',
  'medium',
  'medium',
  'hard',
];

export const DEFAULT_CREDIT_COSTS: Record<InterviewMode, number> = {
  technical: 50,
  hr: 50,
  behavioral: 50,
  system_design: 60,
  coding: 75,
  mixed: 80,
};

export interface PricingPlanConfig {
  id: string;
  name: string;
  amountInr: number;
  credits: number;
  popular: boolean;
  badge?: string;
  description: string;
  features: string[];
}

export const DEFAULT_PRICING_PLANS: PricingPlanConfig[] = [
  {
    id: 'free',
    name: 'Free Starter',
    amountInr: 0,
    credits: 100,
    popular: false,
    description: 'Granted automatically on sign-up for 2 standard interviews.',
    features: [
      '100 welcome credits',
      '2 Technical or HR interviews',
      'Resume parsing + ATS score',
      'PDF scorecard & AI coach',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    amountInr: 100,
    credits: 150,
    popular: false,
    badge: '₹0.67 / credit',
    description: 'Ideal for quick weekend prep before upcoming screening calls.',
    features: [
      '150 interview credits',
      '3 standard sessions (50 cr each)',
      'Adaptive follow-ups included free',
      'Full speech & rubric analytics',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    amountInr: 500,
    credits: 800,
    popular: true,
    badge: 'Best Value • ₹0.625 / credit',
    description: 'Strictly lower per-credit cost for consistent multi-round mastery.',
    features: [
      '800 interview credits',
      '16 standard sessions or 10 coding rounds',
      'JD Gap Matcher & 7-day study plans',
      'Shareable verified report links',
    ],
  },
  {
    id: 'max',
    name: 'Max',
    amountInr: 1000,
    credits: 1800,
    popular: false,
    badge: 'Lowest Rate • ₹0.556 / credit',
    description: 'Complete placement-season bundle for full-loop preparation.',
    features: [
      '1,800 interview credits',
      '36 standard sessions or 22 full loops',
      'Lowest cost per session',
      'Priority AI coach & invoice receipts',
    ],
  },
];

export interface FeatureFlags {
  enableCodingRound: boolean;
  enableFollowUps: boolean;
  enableCoachChat: boolean;
  enableOcrFallback: boolean;
  enableLeaderboard: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  enableCodingRound: true,
  enableFollowUps: true,
  enableCoachChat: true,
  enableOcrFallback: true,
  enableLeaderboard: true,
};

export type ReadinessBand =
  'Ready' | 'Needs Minor Improvement' | 'Significant Improvement Required';

export const READINESS_THRESHOLDS = {
  READY_MIN: 8.0,
  MINOR_MIN: 5.0,
} as const;

export const ERROR_CODES = {
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  CSRF_INVALID: 'CSRF_INVALID',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  INSUFFICIENT_CREDITS: 'INSUFFICIENT_CREDITS',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  PAYMENT_INVALID: 'PAYMENT_INVALID',
  AI_GENERATION_FAILED: 'AI_GENERATION_FAILED',
  CODE_EXECUTION_FAILED: 'CODE_EXECUTION_FAILED',
  UNPROCESSABLE: 'UNPROCESSABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export const BADGE_DEFINITIONS = [
  {
    slug: 'first_interview',
    name: 'First Flight',
    description: 'Completed your first mock interview session.',
    icon: 'Rocket',
  },
  {
    slug: 'five_sessions',
    name: 'Consistent Challenger',
    description: 'Completed 5 full mock interview sessions.',
    icon: 'Flame',
  },
  {
    slug: 'high_scorer',
    name: 'Interview Ready',
    description: 'Achieved a final score of 8.0 or higher.',
    icon: 'Award',
  },
  {
    slug: 'streak_7',
    name: '7-Day Momentum',
    description: 'Maintained a 7-day daily practice streak.',
    icon: 'CalendarCheck',
  },
  {
    slug: 'coder_ace',
    name: 'Algorithm Crafter',
    description: 'Completed a live DSA/Coding interview round.',
    icon: 'Code2',
  },
] as const;
