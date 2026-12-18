import { ERROR_CODES } from '@interviewiq/shared';

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: unknown,
    isOperational = true,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const Errors = {
  unauthorized: (message = 'Authentication required') =>
    new AppError(401, ERROR_CODES.UNAUTHORIZED, message),
  forbidden: (message = 'You do not have permission to access this resource') =>
    new AppError(403, ERROR_CODES.FORBIDDEN, message),
  csrfInvalid: (message = 'Invalid or missing CSRF token') =>
    new AppError(403, ERROR_CODES.CSRF_INVALID, message),
  badRequest: (message: string, details?: unknown) =>
    new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, details),
  notFound: (message = 'Resource not found') => new AppError(404, ERROR_CODES.NOT_FOUND, message),
  insufficientCredits: (required: number, available: number) =>
    new AppError(
      402,
      ERROR_CODES.INSUFFICIENT_CREDITS,
      `Insufficient credits. Required ${required}, available ${available}.`,
      { required, available },
    ),
  conflict: (message: string) => new AppError(409, ERROR_CODES.CONFLICT, message),
  paymentInvalid: (message = 'Payment verification failed') =>
    new AppError(400, ERROR_CODES.PAYMENT_INVALID, message),
  aiFailed: (message = 'AI service failed to produce valid output') =>
    new AppError(502, ERROR_CODES.AI_GENERATION_FAILED, message),
};
