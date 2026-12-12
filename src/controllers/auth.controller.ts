import { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { requireAuthUser } from "../auth/require-auth-user";
import { sendAuthForbidden } from "../auth/auth-error-response";
import { RecaptchaService } from "../services/recaptcha.service";
import { getRecaptchaConfig } from "../config/recaptcha.config";
import { isRecaptchaEnabled } from "../config/environment";

// ✅ Función auxiliar: Validar contraseña fuerte
const validateStrongPassword = (password: string): { valid: boolean; error?: string } => {
  const pwd = String(password).trim();
  
  if (pwd.length < 6) return { valid: false, error: "La contraseña debe tener mínimo 6 caracteres" };
  if (pwd.length > 30) return { valid: false, error: "La contraseña no puede exceder 30 caracteres" };
  if (!/[A-Z]/.test(pwd)) return { valid: false, error: "Debe contener al menos una mayúscula" };
  if (!/[a-z]/.test(pwd)) return { valid: false, error: "Debe contener al menos una minúscula" };
  if (!/\d/.test(pwd)) return { valid: false, error: "Debe contener al menos un número" };
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) {
    return { valid: false, error: "Debe contener al menos un carácter especial (!@#$%^&* etc)" };
  }
  
  return { valid: true };
};

type RegisterMode = "public" | "admin";

async function registerInternal(req: Request, res: Response, mode: RegisterMode) {
  try {
    // Prefer validated & parsed data injected by validateRequest middleware when available (non-blocking)
    const validated = (req as any).validation?.success ? (req as any).validation.data : null;
    if ((req as any).validation && !(req as any).validation.success) {
      // Log for migration monitoring
      console.warn("[registerInternal] incoming payload failed Zod validation", (req as any).validation.error);
    }

    const { nombre, email, password, rol, inquilino_id, propietario_id } = validated ?? req.body;

    // Validaciones básicas
    if (!nombre || String(nombre).trim().length === 0) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El nombre es requerido",
      });
    }
    
    const nombreTrimmed = String(nombre).trim();
    if (nombreTrimmed.length > 50) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El nombre no puede exceder 50 caracteres",
      });
    }

    if (!email || String(email).trim().length === 0) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El email es requerido",
      });
    }

    // Validar formato de email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El email debe tener un formato válido",
      });
    }

    if (!password) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "La contraseña es requerida",
      });
    }

    // Validar contraseña fuerte
    const passwordValidation = validateStrongPassword(password);
    if (!passwordValidation.valid) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: passwordValidation.error || "Contraseña inválida",
      });
    }

    // Validar nombre único
    const existingByName = await prisma.usuarios.findFirst({ where: { nombre: nombreTrimmed } });
    if (existingByName) {
      return sendError(req, res, {
        status: 409,
        code: ERROR_CODES.CONFLICT_DUPLICATE,
        message: "Este nombre de usuario ya está registrado",
      });
    }

    // Validar email único
    const existing = await prisma.usuarios.findUnique({ where: { email: email.trim() }});
    if (existing) {
      return sendError(req, res, {
        status: 409,
        code: ERROR_CODES.CONFLICT_DUPLICATE,
        message: "El email ya está registrado",
      });
    }

    const requestedRol = (rol as string | undefined)?.toLowerCase();
    let effectiveRol: string = "propietario";

    if (mode === "admin") {
      if (
        requestedRol === "admin" ||
        requestedRol === "propietario" ||
        requestedRol === "inquilino"
      ) {
        effectiveRol = requestedRol;
      }
    }

    // Get role_id from role name
    const roleRecord = await prisma.roles.findUnique({
      where: { nombre: effectiveRol.toLowerCase() },
    });
    if (!roleRecord) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: `Rol inválido: ${effectiveRol}`,
      });
    }

    const password_hash = await bcrypt.hash(password.trim(), 10);

    const user = await prisma.usuarios.create({
      data: {
        nombre: nombreTrimmed,
        email: email.trim(),
        password_hash,
        rol_id: roleRecord.id,
      },
    });

    // Optional linkage: admin can link created user with inquilino.
    if (mode === "admin" && effectiveRol === "inquilino" && inquilino_id) {
      try {
        await prisma.inquilinos.update({
          where: { id: BigInt(inquilino_id) },
          data: { usuario_id: user.id },
        });
      } catch (e: any) {
        if (e?.code === "P2025") {
          // Inquilino no encontrado, pero usuario ya fue creado, así que continuar
          console.warn(`[register] Inquilino ${inquilino_id} no encontrado para vincular`);
        } else {
          throw e;
        }
      }
    }

    // Optional linkage: admin can link created user with propietario.
    if (mode === "admin" && effectiveRol === "propietario" && propietario_id) {
      try {
        await prisma.propietarios.update({
          where: { id: BigInt(propietario_id) },
          data: { usuario_id: user.id },
        });
      } catch (e: any) {
        if (e?.code === "P2025") {
          // Propietario no encontrado, pero usuario ya fue creado, así que continuar
          console.warn(`[register] Propietario ${propietario_id} no encontrado para vincular`);
        } else {
          throw e;
        }
      }
    }

    res.status(201).json({
      id: String(user.id),
      nombre: user.nombre,
      email: user.email,
      rol: effectiveRol.toLowerCase(),
    });
  } catch (error: any) {
    console.error("[register] error:", error);
    
    if (error?.code === "P2002") {
        // Duplicado único: nombre o email
        const target = error.meta?.target as string[] | undefined;
        if (target && target.includes("nombre")) {
          return sendError(req, res, {
            status: 409,
            code: ERROR_CODES.CONFLICT_DUPLICATE,
            message: "Este nombre de usuario ya está registrado",
          });
        } else if (target && target.includes("email")) {
          return sendError(req, res, {
            status: 409,
            code: ERROR_CODES.CONFLICT_DUPLICATE,
            message: "El email ya está registrado",
          });
        }
        return sendError(req, res, {
          status: 409,
          code: ERROR_CODES.CONFLICT_DUPLICATE,
          message: "Este registro ya existe",
        });
    }
    
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al crear usuario",
      details: error?.message,
    });
  }
}

export async function register(req: Request, res: Response) {
  return registerInternal(req, res, "public");
}

export async function registerByAdmin(req: Request, res: Response) {
  const user = requireAuthUser(req, res);
  if (!user) return;

  if (user.rol !== "admin") {
    return sendAuthForbidden(req, res, ["admin"]);
  }

  return registerInternal(req, res, "admin");
}

export async function login(req: Request, res: Response) {
  try {
    const { email, password, captchaToken } = req.body;

    // ========== PASO 1: Verificar reCAPTCHA si está habilitado ==========
    if (isRecaptchaEnabled()) {
      // Validar que el token esté presente
      if (!captchaToken) {
        console.warn("[login] reCAPTCHA habilitado pero token no proporcionado", { email });
        return sendError(req, res, {
          status: 422,
          code: ERROR_CODES.RECAPTCHA_MISSING,
          message: "Lo sentimos, en este momento no se puede atender su solicitud",
        });
      }

      try {
        // Verificar token con Google
        const captchaResponse = await RecaptchaService.verifyToken(captchaToken);

        // Validar score
        const config = getRecaptchaConfig();
        if (!RecaptchaService.isScoreValid(captchaResponse, config.scoreThreshold)) {
          const scoreDesc = RecaptchaService.getScoreDescription(captchaResponse.score);
          console.warn("[login] reCAPTCHA score bajo", {
            email,
            score: captchaResponse.score,
            description: scoreDesc,
            threshold: config.scoreThreshold,
          });
          return sendError(req, res, {
            status: 422,
            code: ERROR_CODES.RECAPTCHA_SCORE_LOW,
            message: "Lo sentimos, en este momento no se puede atender su solicitud",
          });
        }

        console.info("[login] reCAPTCHA verificado exitosamente", {
          email,
          score: captchaResponse.score,
        });
      } catch (captchaError) {
        const errorMessage = captchaError instanceof Error ? captchaError.message : "Error desconocido";
        console.error("[login] Error verificando reCAPTCHA", {
          email,
          error: errorMessage,
        });
        return sendError(req, res, {
          status: 422,
          code: ERROR_CODES.RECAPTCHA_VERIFICATION_FAILED,
          message: "Lo sentimos, en este momento no se puede atender su solicitud",
        });
      }
    } else {
      // reCAPTCHA deshabilitado (desarrollo), continuar
      console.debug("[login] reCAPTCHA deshabilitado, continuando sin verificación");
    }

    // ========== PASO 2: Buscar usuario ==========
    const user = await prisma.usuarios.findUnique({
      where: { email },
      include: {
        roles: true,
        inquilinos_inquilinos_usuario_idTousuarios: true,
        propietarios_propietarios_usuario_idTousuarios: true,
      },
    });

    if (!user) {
      console.info("[login] Usuario no encontrado", { email });
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
      });
    }

    // ========== PASO 3: Validar contraseña ==========
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      console.info("[login] Contraseña inválida", { email });
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
      });
    }

    // ========== PASO 4: Generar JWT ==========
    // Get role name (normalize to lowercase for JWT, stored as UPPERCASE in DB)
    const rolNombre = (user.roles?.nombre || "PROPIETARIO").toLowerCase();

    // Get associated business entities based on role
    let inquilinoId: string | null = null;
    let propietarioId: string | null = null;

    if (user.inquilinos_inquilinos_usuario_idTousuarios) {
      inquilinoId = String(user.inquilinos_inquilinos_usuario_idTousuarios.id);
    }

    if (user.propietarios_propietarios_usuario_idTousuarios) {
      propietarioId = String(user.propietarios_propietarios_usuario_idTousuarios.id);
    }

    const secret = process.env.JWT_SECRET as string;
    const token = jwt.sign(
      {
        userId: String(user.id),
        email: user.email,
        rol: rolNombre,
        inquilinoId,
        propietarioId,
      },
      secret,
      { expiresIn: "8h" }
    );

    console.info("[login] Login exitoso", { email, rol: rolNombre });

    res.json({
      token,
      user: {
        id: String(user.id),
        nombre: user.nombre,
        email: user.email,
        rol: rolNombre,
        inquilinoId,
        propietarioId,
      },
    });
  } catch (err: any) {
    console.error("[login] Error no manejado", { error: err?.message, stack: err?.stack });
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al iniciar sesión",
      details: err?.message,
    });
  }
}
