/**
 * Rate Limiting Configuration
 * 
 * Configuración para limitar intentos de login
 * Protege contra ataques de fuerza bruta
 * 
 * Estrategia:
 * - Por IP global: máx 100 intentos cada 5 minutos
 * - Por email específico: máx 10 intentos fallidos cada 15 minutos
 */

export interface RateLimitConfig {
  // Rate limit global por IP
  global: {
    windowMs: number; // Ventana de tiempo en ms
    max: number; // Máximo de intentos
    message: string; // Mensaje de error
  };

  // Rate limit específico para login
  login: {
    windowMs: number;
    max: number;
    skipSuccessfulRequests: boolean; // No contar intentos exitosos
    skipFailedRequests: boolean; // Contar intentos fallidos
  };
}

/**
 * Obtener configuración de rate limiting
 */
export const getRateLimitConfig = (): RateLimitConfig => {
  return {
    // Rate limit global por IP
    // 100 intentos cada 5 minutos
    global: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "300000"), // 5 minutos
      max: parseInt(process.env.RATE_LIMIT_MAX_ATTEMPTS || "100"),
      message: "Demasiados intentos, por favor intente más tarde",
    },

    // Rate limit específico para login
    // Más restrictivo: 10 intentos cada 15 minutos
    login: {
      windowMs: 15 * 60 * 1000, // 15 minutos
      max: 10,
      skipSuccessfulRequests: true, // No contar logins exitosos
      skipFailedRequests: false, // Contar fallos
    },
  };
};

/**
 * Configuración por defecto (fallback)
 */
export const DEFAULT_RATE_LIMIT_CONFIG: RateLimitConfig = {
  global: {
    windowMs: 5 * 60 * 1000,
    max: 100,
    message: "Demasiados intentos, por favor intente más tarde",
  },
  login: {
    windowMs: 15 * 60 * 1000,
    max: 10,
    skipSuccessfulRequests: true,
    skipFailedRequests: false,
  },
};
