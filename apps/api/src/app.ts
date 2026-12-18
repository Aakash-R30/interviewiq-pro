import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import * as Sentry from '@sentry/node';
import { ERROR_CODES } from '@interviewiq/shared';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { isDatabaseReady } from './config/db.js';
import { openApiSpec } from './config/swagger.js';
import { sanitizeNoSqlInjection } from './middleware/sanitize.js';
import { csrfProtection } from './middleware/csrf.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  if (env.SENTRY_DSN) {
    Sentry.init({
      dsn: env.SENTRY_DSN,
      environment: env.NODE_ENV,
      tracesSampleRate: 0.2,
    });
  }

  const app = express();

  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", ...env.corsOriginList],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }) as unknown as express.RequestHandler,
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.corsOriginList.includes(origin)) {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      exposedHeaders: ['X-CSRF-Token', 'X-Request-Id'],
    }),
  );

  app.use((req, res, next) => {
    const reqId = (req.headers['x-request-id'] as string | undefined) || crypto.randomUUID();
    req.id = reqId;
    res.setHeader('X-Request-Id', reqId);
    next();
  });

  app.use(
    pinoHttp({
      logger,
      autoLogging: !env.isTest,
      genReqId: (req) => req.id ?? crypto.randomUUID(),
    }) as unknown as express.RequestHandler,
  );

  app.use(compression() as unknown as express.RequestHandler);
  app.use(cookieParser() as unknown as express.RequestHandler);
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as Request).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use(sanitizeNoSqlInjection);
  app.use(generalLimiter);
  app.use(csrfProtection);

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'interviewiq-pro-api',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      mockModes: {
        ai: env.MOCK_AI,
        payments: env.MOCK_PAYMENTS,
        codeRunner: env.MOCK_CODE_RUNNER,
        auth: env.MOCK_AUTH,
      },
    });
  });

  app.get('/ready', (_req: Request, res: Response) => {
    const dbReady = isDatabaseReady();
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ready' : 'not_ready',
      database: dbReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/docs.json', (_req: Request, res: Response) => {
    res.status(200).json(openApiSpec);
  });
  app.use(
    '/api/docs',
    swaggerUi.serve as unknown as express.RequestHandler[],
    swaggerUi.setup(openApiSpec) as unknown as express.RequestHandler,
  );

  app.use('/api', apiRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: ERROR_CODES.NOT_FOUND,
        message: 'Endpoint not found',
      },
    });
  });

  if (env.SENTRY_DSN) {
    Sentry.setupExpressErrorHandler(app);
  }

  app.use(errorHandler);
  return app;
}
