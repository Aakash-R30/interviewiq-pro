import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const boolStr = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return defaultValue;
      return v.toLowerCase() === 'true' || v === '1';
    });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8000),
  APP_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),

  USE_IN_MEMORY_DB: boolStr(false),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/interviewiq_pro'),

  JWT_SECRET: z.string().min(16).default('dev-change-this-32-char-minimum-jwt-secret-key'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev-change-this-32-char-minimum-refresh-secret-key'),
  CSRF_SECRET: z.string().min(16).default('dev-change-this-32-char-minimum-csrf-secret-key'),
  COOKIE_DOMAIN: z.string().optional().default(''),
  TRUST_PROXY: boolStr(false),

  MOCK_AI: boolStr(true),
  MOCK_PAYMENTS: boolStr(true),
  MOCK_CODE_RUNNER: boolStr(true),
  MOCK_AUTH: boolStr(true),
  ALLOW_DEMO_LOGIN: boolStr(false),

  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  LLM_MODEL_DEFAULT: z.string().default('openai/gpt-4o-mini'),
  LLM_MODEL_EVAL: z.string().default('openai/gpt-4o-mini'),
  LLM_MODEL_CODING: z.string().default('openai/gpt-4o-mini'),
  EMBEDDING_MODEL: z.string().default('openai/text-embedding-3-small'),

  STT_API_URL: z.string().optional().default(''),
  STT_API_KEY: z.string().optional().default(''),
  STT_MODEL: z.string().default('whisper-1'),

  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),

  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),

  JUDGE0_API_URL: z.string().optional().default('http://localhost:2358'),
  JUDGE0_API_KEY: z.string().optional().default(''),

  RESEND_API_KEY: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  MAIL_FROM: z.string().default('noreply@interviewiq.local'),

  SENTRY_DSN: z.string().optional().default(''),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  SEED_ADMIN_EMAIL: z.string().email().default('admin@interviewiq.local'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  corsOriginList: raw.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  isDemoLoginAllowed(): boolean {
    if (this.NODE_ENV === 'production') {
      return this.ALLOW_DEMO_LOGIN;
    }
    return this.MOCK_AUTH || this.ALLOW_DEMO_LOGIN;
  },
};
