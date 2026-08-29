import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { ErrorCode } from "./error-codes";
import { getDefaultErrorMessage } from "./error-messages";

type SendErrorOptions = {
  status: number;
  code: ErrorCode;
  message?: string;
  details?: unknown;
  extra?: Record<string, unknown>;
  traceId?: string;
};

export function getTraceId(req: Request) {
  const headerId = req.header("x-request-id");
  return (headerId && String(headerId).trim()) || randomUUID();
}

export function buildErrorResponse(opts: SendErrorOptions) {
  const message = opts.message ?? getDefaultErrorMessage(opts.code);

  return {
    status: opts.status,
    code: opts.code,
    message,
    traceId: opts.traceId,
    timestamp: new Date().toISOString(),
    ...(opts.details !== undefined ? { details: opts.details } : {}),
    ...(opts.extra || {}),
    // Compatibilidad temporal con el frontend actual
    error: message,
  };
}

export function sendError(req: Request, res: Response, opts: SendErrorOptions) {
  const traceId = opts.traceId ?? getTraceId(req);
  return res.status(opts.status).json(buildErrorResponse({ ...opts, traceId }));
}