import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { sendAuthForbidden, sendAuthInvalidToken, sendAuthNoToken } from "../auth/auth-error-response";
dotenv.config();

export type UserRole = "admin" | "propietario" | "inquilino";

export interface JwtUser {
  userId: string;
  email: string;
  rol: UserRole;
  inquilinoId?: string | null;
  propietarioId?: string | null;
}

export interface AuthRequest extends Request {
  user?: JwtUser;
}

function getBearerToken(header?: string) {
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return null;
  return token;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req.headers.authorization);
  if (!token) {
    return sendAuthNoToken(req, res);
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return sendError(req, res, {
        status: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "JWT secret no configurado",
      });
    }

    const payload = jwt.verify(token, secret) as JwtUser;
    if (!payload?.userId || !payload?.rol) {
      return sendAuthInvalidToken(req, res);
    }
    req.user = payload;
    next();
  } catch (err) {
    return sendAuthInvalidToken(req, res);
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const rol = req.user?.rol;
    if (!rol) {
      return sendAuthNoToken(req, res);
    }
    if (!roles.includes(rol)) {
      return sendAuthForbidden(req, res, roles);
    }
    next();
  };
}
