import { Response } from "express";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";
import { AuthRequest } from "../middlewares/auth";

// ✅ Obtener todos los propietarios
export const getPropietarios = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Solo ADMIN puede listar propietarios
    if (user.rol !== "admin") {
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
      });
    }

    const propietarios = await prisma.propietarios.findMany({
      orderBy: { creado_en: "desc" },
      select: {
        id: true,
        nombre: true,
        dni: true,
        telefono: true,
        correo: true,
        activo: true,
        usuario_id: true,
        creado_en: true,
      },
    });
    res.json(propietarios);
  } catch (error) {
    console.error("[getPropietarios] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener propietarios",
    });
  }
};

// ✅ Obtener un propietario por ID
export const getPropietarioById = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Solo ADMIN puede ver propietarios individuales
    if (user.rol !== "admin") {
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
      });
    }

    const { id } = req.params;
    const propietario = await prisma.propietarios.findFirst({
      where: { id: BigInt(id) },
      select: {
        id: true,
        nombre: true,
        dni: true,
        telefono: true,
        correo: true,
        activo: true,
        usuario_id: true,
        creado_en: true,
        contratos: {
          select: { id: true, fecha_inicio: true, fecha_fin: true },
        },
        departamentos: {
          select: { id: true, nombre: true },
        },
      },
    });
    if (!propietario) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Propietario no encontrado",
      });
    }
    res.json(propietario);
  } catch (error) {
    console.error("[getPropietarioById] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener propietario",
    });
  }
};

// ✅ Crear un nuevo propietario
export const createPropietario = async (req: AuthRequest, res: Response) => {
  try {
    const { nombre, dni, telefono, correo, activo } = req.body;

    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Solo ADMIN puede crear propietarios
    if (user.rol !== "admin") {
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
      });
    }

    // Validar campos requeridos
    if (!nombre) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "El nombre es requerido",
      });
    }

    const nuevo = await prisma.propietarios.create({
      data: {
        nombre,
        dni: dni || null,
        telefono: telefono || null,
        correo: correo || null,
        activo: activo !== undefined ? activo : true,
        creado_por: BigInt(user.userId),
      } as any,
    });
    res.status(201).json(nuevo);
  } catch (error) {
    console.error("[createPropietario] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al crear propietario",
    });
  }
};

// ✅ Actualizar propietario
export const updatePropietario = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, dni, telefono, correo, activo } = req.body;

    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Solo ADMIN puede actualizar propietarios
    if (user.rol !== "admin") {
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
      });
    }

    const actualizado = await prisma.propietarios.update({
      where: { id: BigInt(id) },
      data: {
        ...(nombre && { nombre }),
        ...(dni !== undefined && { dni: dni || null }),
        ...(telefono !== undefined && { telefono: telefono || null }),
        ...(correo !== undefined && { correo: correo || null }),
        ...(activo !== undefined && { activo }),
        actualizado_en: new Date(),
      },
    });
    res.json(actualizado);
  } catch (error) {
    console.error("[updatePropietario] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al actualizar propietario",
    });
  }
};

// ✅ Eliminar propietario
export const deletePropietario = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Solo ADMIN puede eliminar propietarios
    if (user.rol !== "admin") {
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
      });
    }

    await prisma.propietarios.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Propietario eliminado correctamente" });
  } catch (error: any) {
    console.error("[deletePropietario] error:", error);
    if (error?.code === "P2003") {
      return sendError(req, res, {
        status: 409,
        code: ERROR_CODES.DEPENDENCY_CONFLICT,
        message: "No se puede eliminar el propietario porque tiene departamentos o contratos asociados.",
      });
    }
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al eliminar propietario",
    });
  }
};

// ✅ Obtener propietarios disponibles (sin usuario vinculado)
export const getDisponibles = async (req: any, res: Response) => {
  try {
    const propietarios = await prisma.propietarios.findMany({
      where: { usuario_id: null },
      select: {
        id: true,
        nombre: true,
        correo: true,
      },
      orderBy: { nombre: "asc" },
    });
    res.json(propietarios);
  } catch (error) {
    console.error("[getDisponibles] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener propietarios disponibles",
    });
  }
};

// ✅ Obtener TODOS los propietarios (incluyendo los que ya tienen usuario vinculado)
export const getTodos = async (req: any, res: Response) => {
  try {
    const propietarios = await prisma.propietarios.findMany({
      select: {
        id: true,
        nombre: true,
        correo: true,
        usuario_id: true,
      },
      orderBy: { nombre: "asc" },
    });
    res.json(propietarios);
  } catch (error) {
    console.error("[getTodos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener propietarios",
    });
  }
};

// ✅ Obtener propietarios disponibles (sin usuario vinculado) con usuario_id incluido
export const getDisponiblesConUsuarioId = async (req: any, res: Response) => {
  try {
    const propietarios = await prisma.propietarios.findMany({
      select: {
        id: true,
        nombre: true,
        correo: true,
        usuario_id: true,
      },
      orderBy: { nombre: "asc" },
    });
    res.json(propietarios);
  } catch (error) {
    console.error("[getDisponiblesConUsuarioId] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener propietarios",
    });
  }
};
