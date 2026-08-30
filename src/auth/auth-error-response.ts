import { Request, Response } from "express";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";

type BearerErrorCode = "invalid_request" | "invalid_token" | "insufficient_scope";

function setWwwAuthenticate(
  res: Response,
  opts: {
    error?: BearerErrorCode;
    description?: string;
    scope?: string;
  },
) {
  const parts = ["Bearer realm=\"api\""];

  if (opts.error) parts.push(`error=\"${opts.error}\"`);
  if (opts.description) parts.push(`error_description=\"${opts.description}\"`);
  if (opts.scope) parts.push(`scope=\"${opts.scope}\"`);

  res.setHeader("WWW-Authenticate", parts.join(", "));
}

export function sendAuthNoToken(req: Request, res: Response) {
  setWwwAuthenticate(res, {
    error: "invalid_request",
    description: "Missing or malformed Bearer token",
  });

  return sendError(req, res, {
    status: 401,
    code: ERROR_CODES.AUTH_NO_TOKEN,
  });
}

export function sendAuthInvalidToken(req: Request, res: Response) {
  setWwwAuthenticate(res, {
    error: "invalid_token",
    description: "The access token is invalid or expired",
  });

  return sendError(req, res, {
    status: 401,
    code: ERROR_CODES.AUTH_INVALID_TOKEN,
  });
}

export function sendAuthForbidden(req: Request, res: Response, requiredRoles?: string[]) {
  setWwwAuthenticate(res, {
    error: "insufficient_scope",
    description: "Insufficient permissions for this resource",
    scope: requiredRoles?.join(" "),
  });

  return sendError(req, res, {
    status: 403,
    code: ERROR_CODES.AUTH_FORBIDDEN,
  });
}
