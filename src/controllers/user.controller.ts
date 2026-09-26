import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";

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

// ✅ Obtener todos los usuarios
export const getUsers = async (_req: Request, res: Response) => {
  try {
    const users = await prisma.usuarios.findMany({
      include: {
        roles: true,
        propietarios_propietarios_usuario_idTousuarios: {
          select: { id: true }
        },
        inquilinos_inquilinos_usuario_idTousuarios: {
          select: { id: true }
        }
      },
      orderBy: { creado_en: "desc" },
    });
    
    // Normalizar respuesta para que tenga `rol` en lugar de `roles.nombre` y agregar propietario_id e inquilino_id
    const normalized = users.map((u: typeof users[0]) => ({
      ...u,
      rol: u.roles?.nombre || "PROPIETARIO",
      propietario_id: u.propietarios_propietarios_usuario_idTousuarios?.id || null,
      inquilino_id: u.inquilinos_inquilinos_usuario_idTousuarios?.id || null,
    }));
    
    res.json(normalized);
  } catch (error: any) {
    console.error("[getUsers] error:", error);
    return sendError(_req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener usuarios",
    });
  }
};

// ✅ Obtener usuario por ID
export const getUserById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = await prisma.usuarios.findUnique({
      where: { id: BigInt(id) },
      include: {
        roles: true,
        propietarios_propietarios_usuario_idTousuarios: {
          select: { id: true }
        },
        inquilinos_inquilinos_usuario_idTousuarios: {
          select: { id: true }
        }
      },
    });

    if (!user) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Usuario no encontrado",
      });
    }

    res.json({
      ...user,
      rol: user.roles?.nombre || "PROPIETARIO",
      propietario_id: user.propietarios_propietarios_usuario_idTousuarios?.id || null,
      inquilino_id: user.inquilinos_inquilinos_usuario_idTousuarios?.id || null,
    });
  } catch (error: any) {
    console.error("[getUserById] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener usuario",
    });
  }
};

// ✅ Actualizar usuario
export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    // Prefer validated data when provided by validateRequest middleware (non-blocking)
    const validated = (req as any).validation?.success ? (req as any).validation.data : null;
    if ((req as any).validation && !(req as any).validation.success) {
      console.warn("[updateUser] incoming payload failed Zod validation", (req as any).validation.error);
    }

    const { nombre, email, rol, password, inquilino_id, propietario_id, activo } = validated ?? req.body;

    // Validaciones
    if (nombre && String(nombre).trim().length === 0) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El nombre no puede estar vacío",
      });
    }
    if (email && String(email).trim().length === 0) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El email no puede estar vacío",
      });
    }

    // Obtener usuario actual con relaciones para detectar cambios de rol
    const currentUser = await prisma.usuarios.findUnique({
      where: { id: BigInt(id) },
      include: { 
        roles: true,
        inquilinos_inquilinos_usuario_idTousuarios: true,
        propietarios_propietarios_usuario_idTousuarios: true,
      },
    });
    if (!currentUser) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Usuario no encontrado",
      });
    }

    const data: any = {};
    
    if (nombre !== undefined) data.nombre = nombre;
    if (email !== undefined) data.email = email;
    if (activo !== undefined) data.activo = activo;
    
    data.actualizado_en = new Date();

    // ✅ POLÍTICA: No permitir cambios de rol una vez creado el usuario
    if (rol) {
      const requestedRol = String(rol).toLowerCase();
      const currentRol = currentUser.roles?.nombre?.toLowerCase();
      
      if (requestedRol !== currentRol) {
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "No se puede cambiar el rol de un usuario existente. Por política, debe crear un nuevo usuario.",
        });
      }
    }

    // ✅ POLÍTICA: No permitir cambios de vinculación (inquilino_id o propietario_id) en EDIT
    if (inquilino_id !== undefined && inquilino_id !== null) {
      const currentInquilinoId = currentUser.inquilinos_inquilinos_usuario_idTousuarios?.id;
      if (String(inquilino_id) !== String(currentInquilinoId || "")) {
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "No se puede cambiar la vinculación de un usuario existente",
        });
      }
    }

    if (propietario_id !== undefined && propietario_id !== null) {
      const currentPropietarioId = currentUser.propietarios_propietarios_usuario_idTousuarios?.id;
      if (String(propietario_id) !== String(currentPropietarioId || "")) {
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "No se puede cambiar la vinculación de un usuario existente",
        });
      }
    }

    if (password) {
      // Validar contraseña fuerte
      const validation = validateStrongPassword(password);
      if (!validation.valid) {
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: validation.error || "Contraseña inválida",
        });
      }
      data.password_hash = await bcrypt.hash(password.trim(), 10);
    }

    const updated = await prisma.usuarios.update({
      where: { id: BigInt(id) },
      data,
      include: {
        roles: true,
      },
    });

    // Establecer nuevos vínculos según el rol con validación
    if (updated.roles?.nombre === "inquilino" && inquilino_id) {
      // Validar que el inquilino no esté vinculado a otro usuario
      const inq = await prisma.inquilinos.findUnique({
        where: { id: BigInt(inquilino_id) },
        select: { usuario_id: true }
      });
      if (inq && inq.usuario_id && inq.usuario_id !== BigInt(id)) {
        return sendError(req, res, {
          status: 409,
          code: ERROR_CODES.CONFLICT_DUPLICATE,
          message: "Este inquilino ya está vinculado a otro usuario",
        });
      }
      await prisma.inquilinos.update({
        where: { id: BigInt(inquilino_id) },
        data: { usuario_id: BigInt(id) },
      });
    }

    if (updated.roles?.nombre === "propietario" && propietario_id) {
      // Validar que el propietario no esté vinculado a otro usuario
      const prop = await prisma.propietarios.findUnique({
        where: { id: BigInt(propietario_id) },
        select: { usuario_id: true }
      });
      if (prop && prop.usuario_id && prop.usuario_id !== BigInt(id)) {
        return sendError(req, res, {
          status: 409,
          code: ERROR_CODES.CONFLICT_DUPLICATE,
          message: "Este propietario ya está vinculado a otro usuario",
        });
      }
      await prisma.propietarios.update({
        where: { id: BigInt(propietario_id) },
        data: { usuario_id: BigInt(id) },
      });
    }

    res.json({
      ...updated,
      rol: updated.roles?.nombre || null,
    });
  } catch (error: any) {
    console.error("[updateUser] error:", error);
    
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
            message: "Ya existe un usuario con ese email",
          });
        }
        return sendError(req, res, {
          status: 409,
          code: ERROR_CODES.CONFLICT_DUPLICATE,
          message: "Este registro ya existe",
        });
      }
      if (error.code === "P2025") {
        // Usuario no encontrado
        return sendError(req, res, {
          status: 404,
          code: ERROR_CODES.RESOURCE_NOT_FOUND,
          message: "Usuario no encontrado",
        });
      }
      if (error.code === "P2003") {
        // Foreign key error
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "El inquilino o propietario especificado no existe",
        });
      }
    
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al actualizar usuario",
      details: error.message,
    });
  }
};

// ✅ Eliminar usuario
export const deleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.usuarios.delete({
      where: { id: BigInt(id) },
    });

    res.json({ message: "Usuario eliminado correctamente" });
  } catch (error: any) {
    console.error("[deleteUser] error:", error);
    
    if (error?.code === "P2025") {
        // Usuario no encontrado
        return sendError(req, res, {
          status: 404,
          code: ERROR_CODES.RESOURCE_NOT_FOUND,
          message: "Usuario no encontrado",
        });
      }
      if (error.code === "P2003") {
        // Constraint de usuario referenciado en otras tablas
        return sendError(req, res, {
          status: 409,
          code: ERROR_CODES.DEPENDENCY_CONFLICT,
          message: "No se puede eliminar el usuario porque está referenciado en otras tablas",
        });
      }
    
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al eliminar usuario",
    });
  }
};
