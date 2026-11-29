/**
 * Auth helper — generates JWT tokens for test roles without hitting the login endpoint.
 *
 * These tokens are signed with the same JWT_SECRET used by the application,
 * so the authMiddleware accepts them exactly as it would accept real tokens.
 *
 * Security note: JWT_SECRET is loaded from .env.test — never the production secret.
 */
import jwt from "jsonwebtoken";

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("[test auth.helper] JWT_SECRET is not set in the test environment.");
  }
  return secret;
}

export function generateAdminToken(userId: string): string {
  return jwt.sign(
    { userId, email: `admin-${userId}@test.qp`, rol: "admin" },
    getSecret(),
    { expiresIn: "1h" }
  );
}

export function generatePropietarioToken(userId: string, propietarioId: string): string {
  return jwt.sign(
    {
      userId,
      email: `prop-${userId}@test.qp`,
      rol: "propietario",
      propietarioId,
    },
    getSecret(),
    { expiresIn: "1h" }
  );
}

export function generateInquilinoToken(userId: string, inquilinoId: string): string {
  return jwt.sign(
    {
      userId,
      email: `inq-${userId}@test.qp`,
      rol: "inquilino",
      inquilinoId,
    },
    getSecret(),
    { expiresIn: "1h" }
  );
}
