/**
 * reCAPTCHA Service - Backend
 * Verifica tokens de reCAPTCHA con Google API
 * 
 * Responsabilidades:
 * - Verificar tokens reCAPTCHA
 * - Validar scores
 * - Manejar errores
 * - Logging detallado
 */

import { getRecaptchaConfig } from "../config/recaptcha.config";
import { isRecaptchaEnabled } from "../config/environment";

/**
 * Testing Secret Key de Google (para desarrollo y testing)
 * Esta clave puede no retornar score en la respuesta
 */
const GOOGLE_TESTING_SECRET_KEY = "6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe";

/**
 * Interfaz para respuesta de Google reCAPTCHA
 */
export interface RecaptchaVerifyResponse {
  success: boolean;
  score?: number; // Puede ser undefined en testing
  action: string;
  challenge_ts: string;
  hostname: string;
  error_codes?: string[];
}

/**
 * Clase para verificar reCAPTCHA
 */
export class RecaptchaService {
  /**
   * Verificar token de reCAPTCHA con Google
   * 
   * @param token - Token obtenido del frontend
   * @returns RecaptchaVerifyResponse - Respuesta de Google
   * @throws Error si la verificación falla
   */
  static async verifyToken(token: string): Promise<RecaptchaVerifyResponse> {
    const config = getRecaptchaConfig();

    // Si reCAPTCHA está deshabilitado (desarrollo), retornar respuesta simulada
    if (!isRecaptchaEnabled()) {
      console.debug("[reCAPTCHA] Verificación deshabilitada en este ambiente");
      return {
        success: true,
        score: 0.9,
        action: "login",
        challenge_ts: new Date().toISOString(),
        hostname: "localhost",
      };
    }

    // Validar que tengamos Secret Key
    if (!config.secretKey) {
      console.error("[reCAPTCHA] Secret Key no configurado");
      throw new Error("reCAPTCHA Secret Key no configurado");
    }

    // Validar que tengamos token
    if (!token) {
      console.error("[reCAPTCHA] Token no proporcionado");
      throw new Error("reCAPTCHA token es requerido");
    }

    try {
      console.debug(`[reCAPTCHA] Verificando token con Google...`);

      // Llamar Google reCAPTCHA API
      const response = await fetch(config.verifyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: `secret=${config.secretKey}&response=${token}`,
        signal: AbortSignal.timeout(config.timeout),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[reCAPTCHA] Google API error: ${response.status} - ${errorText}`);
        throw new Error(`Google API retornó: ${response.status}`);
      }

      const data = (await response.json()) as RecaptchaVerifyResponse;

      if (!data.success) {
        const errorCodes = data.error_codes?.join(", ") || "desconocido";
        console.error(`[reCAPTCHA] Verificación falló: ${errorCodes}`);
        throw new Error(`Verificación falló: ${errorCodes}`);
      }

      // 🔧 FIX: Las Testing Keys pueden no retornar score
      // Usar score por defecto (0.9) si se está usando Testing Key y no viene en la respuesta
      if (data.score === undefined && config.secretKey === GOOGLE_TESTING_SECRET_KEY) {
        data.score = 0.9; // ✅ Testing mode: usar score alto por defecto
        console.debug("[reCAPTCHA] Testing mode: usando score por defecto 0.9");
      }

      console.debug(`[reCAPTCHA] Token verificado exitosamente. Score: ${data.score}`);
      return data;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Error desconocido";
      console.error(`[reCAPTCHA] Error verificando token: ${errorMessage}`);
      throw error;
    }
  }

  /**
   * Validar que el score sea aceptable
   * 
   * @param response - Respuesta de Google
   * @param threshold - Threshold mínimo (default: 0.5)
   * @returns boolean - true si score >= threshold
   */
  static isScoreValid(response: RecaptchaVerifyResponse, threshold: number = 0.5): boolean {
    // Si no hay score, considerar inválido
    if (response.score === undefined) return false;
    return response.success && response.score >= threshold;
  }

  /**
   * Obtener descripción del score (para logging)
   * 
   * @param score - Score (0-1) o undefined
   * @returns string - Descripción del score
   */
  static getScoreDescription(score: number | undefined): string {
    if (score === undefined) return "Sin score (testing)";
    if (score >= 0.9) return "Muy probablemente humano";
    if (score >= 0.7) return "Probablemente humano";
    if (score >= 0.5) return "Ambiguo";
    if (score >= 0.3) return "Probablemente bot";
    return "Muy probablemente bot";
  }

  /**
   * Verificar si reCAPTCHA está habilitado en este ambiente
   */
  static isEnabled(): boolean {
    return isRecaptchaEnabled();
  }
}
