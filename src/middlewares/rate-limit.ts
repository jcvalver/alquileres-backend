/**
 * Rate Limiting Middleware
 * Limita cantidad de requests por IP y por email
 * 
 * Protege contra ataques de fuerza bruta
 */

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { getRateLimitConfig } from "../config/rate-limit.config";
import { isRateLimitEnabled } from "../config/environment";

/**
 * Rate limit global por IP
 * Aplica a todos los endpoints
 * 100 intentos cada 5 minutos
 */
export const globalLimiter = rateLimit({
  ...getRateLimitConfig().global,
  skip: () => !isRateLimitEnabled(), // Saltarse si está deshabilitado
  handler: (req, res) => {
    console.warn(`[rate-limit] IP bloqueada por exceso: ${req.ip}`);
    res.status(429).json({
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Demasiados intentos, por favor intente más tarde",
        statusCode: 429,
      },
    });
  },
});

/**
 * Rate limit específico para login
 * 10 intentos cada 15 minutos por email
 * No contar intentos exitosos
 */
export const loginLimiter = rateLimit({
  ...getRateLimitConfig().login,
  skip: () => !isRateLimitEnabled(), // Saltarse si está deshabilitado
  keyGenerator: (req, res) => {
    // Usar email como clave si está disponible
    const email = req.body?.email;
    if (email) {
      return `login_${email}`;
    }
    // Fallback a IP helper (maneja IPv6 correctamente)
    return (ipKeyGenerator as any)(req, res);
  },
  handler: (req, res) => {
    const email = req.body?.email || "unknown";
    console.warn(`[rate-limit] Login bloqueado por exceso: ${email}`);
    res.status(429).json({
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Demasiados intentos. Por favor intente más tarde",
        statusCode: 429,
      },
    });
  },
});
