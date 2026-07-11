import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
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
  if (!header) return res.status(401).json({ message: "No token" });
  const token = header.split(" ")[1];
  try {
    const secret = process.env.JWT_SECRET as string;
    const payload = jwt.verify(token, secret) as JwtUser;
    if (!payload?.userId || !payload?.rol) return res.status(401).json({ message: "Token inválido" });
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Token inválido" });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const rol = req.user?.rol;
    if (!rol) return res.status(401).json({ message: "No token" });
    if (!roles.includes(rol)) return res.status(403).json({ message: "Sin permisos" });
    next();
  };
}
