/**
 * reCAPTCHA v3 Configuration - Backend
 * Configuración centralizada para verificación de reCAPTCHA
 * 
 * Este servicio verifica tokens con Google en backend
 * Se ejecuta antes de validar credenciales de usuario
 */

export interface RecaptchaConfig {
  secretKey: string;
  enabled: boolean;
  scoreThreshold: number;
  verifyUrl: string;
  timeout: number;
}

/**
 * Obtener configuración de reCAPTCHA según ambiente
 */
export const getRecaptchaConfig = (): RecaptchaConfig => {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY || "";
  const enabled = process.env.RECAPTCHA_ENABLED === "true";

  return {
    // Secret Key protegido - NUNCA debe exponerse
    secretKey,

    // Habilitar/deshabilitar por ambiente
    // true = producción (verificar con Google)
    // false = desarrollo (saltarse verificación)
    enabled,

    // Score threshold (0.0 - 1.0)
    // Scores >= 0.5 = permitir login
    // Scores < 0.5 = rechazar login
    scoreThreshold: parseFloat(process.env.RECAPTCHA_SCORE_THRESHOLD || "0.5"),

    // Google reCAPTCHA API endpoint
    verifyUrl: "https://www.google.com/recaptcha/api/siteverify",

    // Timeout máximo para verificar con Google (ms)
    timeout: 5000,
  };
};

/**
 * Configuración por defecto (fallback)
 */
export const DEFAULT_RECAPTCHA_CONFIG: RecaptchaConfig = {
  secretKey: "",
  enabled: false,
  scoreThreshold: 0.5,
  verifyUrl: "https://www.google.com/recaptcha/api/siteverify",
  timeout: 5000,
};
