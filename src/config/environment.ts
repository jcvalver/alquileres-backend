/**
 * Environment Configuration
 * Gestiona configuración por ambiente
 * 
 * Ambientes soportados:
 * - development: Desarrollo local
 * - staging: Entorno de pruebas (similar a prod)
 * - production: Producción
 */

export type Environment = "development" | "staging" | "production";

export interface EnvironmentConfig {
  nodeEnv: Environment;
  recaptchaEnabled: boolean;
  rateLimitEnabled: boolean;
  logLevel: "debug" | "info" | "warn" | "error";
}

/**
 * Obtener configuración actual según NODE_ENV
 * Lee variables de entorno con fallbacks por ambiente
 */
export const getEnvironmentConfig = (): EnvironmentConfig => {
  const env = (process.env.NODE_ENV || "development") as Environment;

  // Leer valor de RECAPTCHA_ENABLED desde .env, con fallback según ambiente
  const getRecaptchaEnabledValue = (): boolean => {
    if (process.env.RECAPTCHA_ENABLED !== undefined) {
      return process.env.RECAPTCHA_ENABLED === "true";
    }
    // Fallback por ambiente si no está definido en .env
    return env !== "development";
  };

  const configs: Record<Environment, EnvironmentConfig> = {
    development: {
      nodeEnv: "development",
      recaptchaEnabled: getRecaptchaEnabledValue(), // Lee desde .env o false por defecto
      rateLimitEnabled: true, // Mantener rate limiting para testing
      logLevel: "debug",
    }, 
    staging: {
      nodeEnv: "staging",
      recaptchaEnabled: getRecaptchaEnabledValue(), // Lee desde .env o true por defecto
      rateLimitEnabled: true,
      logLevel: "info",
    },
    production: {
      nodeEnv: "production",
      recaptchaEnabled: getRecaptchaEnabledValue(), // Lee desde .env o true por defecto
      rateLimitEnabled: true,
      logLevel: "warn",
    },
  };

  return configs[env] || configs.development;
};

/**
 * Verificar si reCAPTCHA debe estar habilitado
 */
export const isRecaptchaEnabled = (): boolean => {
  return getEnvironmentConfig().recaptchaEnabled;
};

/**
 * Verificar si rate limiting debe estar habilitado
 */
export const isRateLimitEnabled = (): boolean => {
  return getEnvironmentConfig().rateLimitEnabled;
};

/**
 * Obtener log level actual
 */
export const getLogLevel = (): string => {
  return getEnvironmentConfig().logLevel;
};
