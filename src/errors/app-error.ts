import { ErrorCode, ERROR_CODES } from "./error-codes";
import { getDefaultErrorMessage } from "./error-messages";

export class AppError extends Error {
  status: number;
  code: ErrorCode;
  details?: unknown;

  constructor(status: number, code: ErrorCode, message?: string, details?: unknown) {
    super(message ?? getDefaultErrorMessage(code));
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function internalError(message?: string, details?: unknown) {
  return new AppError(500, ERROR_CODES.INTERNAL_ERROR, message, details);
}