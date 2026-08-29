import express from "express";
import multer from "multer";
import { isAppError } from "./app-error";
import { ERROR_CODES } from "./error-codes";
import { sendError } from "./error-response";

export function globalErrorHandler(
  err: unknown,
  req: express.Request,
  res: express.Response,
  _next: express.NextFunction,
) {
  if (isAppError(err)) {
    return sendError(req, res, {
      status: err.status,
      code: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
  }

  if (err instanceof multer.MulterError) {
    switch (err.code) {
      case "LIMIT_FILE_SIZE":
        return sendError(req, res, {
          status: 413,
          code: ERROR_CODES.FILE_TOO_LARGE,
          extra: { multerCode: err.code },
        });
      case "LIMIT_UNEXPECTED_FILE":
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.FILE_INVALID_FIELD,
          message: "Archivo/campo no permitido (verifica nombre del campo y que sea imagen)",
          extra: { multerCode: err.code, field: err.field },
        });
      default:
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.FILE_UPLOAD_ERROR,
          extra: { multerCode: err.code },
        });
    }
  }

  if (err && typeof err === "object" && "message" in err) {
    const showDetails = String(process.env.NODE_ENV || "").toLowerCase() !== "production";
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      ...(showDetails ? { details: String((err as { message?: unknown }).message) } : {}),
    });
  }

  return sendError(req, res, {
    status: 500,
    code: ERROR_CODES.INTERNAL_ERROR,
  });
}