import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES } from '@interviewiq/shared';
import { AppError } from '../utils/errors.js';
import { logger } from '../config/logger.js';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.id ? String(req.id) : undefined;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Validation failed',
        details: err.flatten(),
        ...(requestId ? { requestId } : {}),
      },
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const errRecord = err as { code?: unknown; name?: unknown; message?: unknown };
    if (errRecord.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Uploaded file exceeds the 5 MB limit',
          ...(requestId ? { requestId } : {}),
        },
      });
      return;
    }
    if (errRecord.code === 11000) {
      res.status(409).json({
        error: {
          code: ERROR_CODES.CONFLICT,
          message: 'Duplicate resource conflict',
          ...(requestId ? { requestId } : {}),
        },
      });
      return;
    }
    if (errRecord.name === 'CastError') {
      res.status(400).json({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Invalid identifier format',
          ...(requestId ? { requestId } : {}),
        },
      });
      return;
    }
  }

  logger.error({ err, requestId, path: req.path }, 'Unhandled server error');
  res.status(500).json({
    error: {
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'An unexpected server error occurred',
      ...(requestId ? { requestId } : {}),
    },
  });
}
