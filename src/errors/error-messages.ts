import { ErrorCode, ERROR_CODES } from "./error-codes";

export const DEFAULT_ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ERROR_CODES.AUTH_NO_TOKEN]: "No token",
  [ERROR_CODES.AUTH_INVALID_TOKEN]: "Token inválido",
  [ERROR_CODES.AUTH_FORBIDDEN]: "Sin permisos",
  [ERROR_CODES.AUTH_INVALID_CREDENTIALS]: "Credenciales inválidas",

  // reCAPTCHA errors
  [ERROR_CODES.RECAPTCHA_MISSING]: "Token de reCAPTCHA no proporcionado",
  [ERROR_CODES.RECAPTCHA_VERIFICATION_FAILED]: "Verificación de reCAPTCHA falló",
  [ERROR_CODES.RECAPTCHA_SCORE_LOW]: "Score de reCAPTCHA por debajo del threshold",

  // Rate limiting errors
  [ERROR_CODES.RATE_LIMIT_EXCEEDED]: "Demasiados intentos",

  // Validation & data errors
  [ERROR_CODES.VALIDATION_FAILED]: "Datos inválidos",
  [ERROR_CODES.RESOURCE_NOT_FOUND]: "Recurso no encontrado",
  [ERROR_CODES.CONFLICT_DUPLICATE]: "El registro ya existe",
  [ERROR_CODES.DEPENDENCY_CONFLICT]: "No se puede completar la operación por dependencias asociadas",
  [ERROR_CODES.FILE_TOO_LARGE]: "Archivo demasiado grande",
  [ERROR_CODES.FILE_INVALID_FIELD]: "Archivo/campo no permitido",
  [ERROR_CODES.FILE_UPLOAD_ERROR]: "Error subiendo archivo",
  [ERROR_CODES.INTERNAL_ERROR]: "Error interno",
  [ERROR_CODES.SERVICE_UNAVAILABLE]: "Servicio temporalmente no disponible",
};

export function getDefaultErrorMessage(code: ErrorCode) {
  return DEFAULT_ERROR_MESSAGES[code];
}