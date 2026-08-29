import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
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

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header) {
    return sendError(req, res, {
      status: 401,
      code: ERROR_CODES.AUTH_NO_TOKEN,
    });
  }
  const token = header.split(" ")[1];
  try {
    const secret = process.env.JWT_SECRET as string;
    const payload = jwt.verify(token, secret) as JwtUser;
    if (!payload?.userId || !payload?.rol) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_INVALID_TOKEN,
      });
    }
    req.user = payload;
    next();
  } catch (err) {
    return sendError(req, res, {
      status: 401,
      code: ERROR_CODES.AUTH_INVALID_TOKEN,
    });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const rol = req.user?.rol;
    if (!rol) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }
    if (!roles.includes(rol)) {
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
      });
    }
    next();
  };
}
