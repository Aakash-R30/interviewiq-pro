import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { logger } from './config/logger.js';
import { ensureSettingsSeeded } from './services/settingsService.js';
import { ensureBadgesSeeded } from './services/gamificationService.js';
import { ensureKnowledgeSeeded } from './ai/ragService.js';
import { PromoCode } from './models/PromoCode.js';

async function bootstrap() {
  await connectDatabase();
  await Promise.all([
    ensureSettingsSeeded(),
    ensureBadgesSeeded(),
    ensureKnowledgeSeeded(),
    ...(env.isDemoLoginAllowed()
      ? [
          PromoCode.updateOne(
            { code: 'LAUNCH50' },
            {
              $setOnInsert: {
                code: 'LAUNCH50',
                type: 'bonus_credits',
                value: 50,
                maxUses: 500,
                isActive: true,
              },
            },
            { upsert: true },
          ),
        ]
      : []),
  ]);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        nodeEnv: env.NODE_ENV,
        mockAi: env.MOCK_AI,
        mockPayments: env.MOCK_PAYMENTS,
        mockAuth: env.MOCK_AUTH,
      },
      `InterviewIQ Pro API listening on http://localhost:${env.PORT}`,
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown started');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Fatal error during API startup');
  process.exit(1);
});
