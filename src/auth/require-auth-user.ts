import { Request, Response } from "express";
import { AuthRequest, JwtUser } from "../middlewares/auth";
import { sendAuthNoToken } from "./auth-error-response";

export function requireAuthUser(req: Request, res: Response): JwtUser | null {
  const user = (req as AuthRequest).user;

  if (!user) {
    sendAuthNoToken(req, res);
    return null;
  }

  return user;
}
