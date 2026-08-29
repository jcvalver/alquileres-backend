import { Response } from "express";
import { Prisma } from "@prisma/client";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";
import { AuthRequest } from "../middlewares/auth";

// ✅ Obtener todos los inquilinos
export const getInquilinos = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    let inquilinos: any[] = [];

    if (user.rol === "admin") {
      // Admin ve todos los inquilinos
      inquilinos = await prisma.inquilinos.findMany({
        orderBy: { creado_en: "desc" },
        select: {
          id: true,
          nombre: true,
          apellido: true,
          dni: true,
          telefono: true,
          correo: true,
          direccion: true,
          usuario_id: true,
          propietario_id: true,
          activo: true,
        },
      });
    } else if (user.rol === "propietario") {
      // Propietario ve inquilinos a través de sus contratos O que creó directamente
      inquilinos = await prisma.inquilinos.findMany({
        where: {
          OR: [
            // Inquilinos en contratos de departamentos que le pertenecen
            {
              contratos: {
                some: {
                  departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) },
                },
              },
            },
            // Inquilinos asignados directamente a él
            { propietario_id: BigInt(user.propietarioId || user.userId) },
          ],
        },
        distinct: ["id"],
        orderBy: { creado_en: "desc" },
        select: {
          id: true,
          nombre: true,
          apellido: true,
          dni: true,
          telefono: true,
          correo: true,
          direccion: true,
          usuario_id: true,
          propietario_id: true,
          activo: true,
        },
      });
    } else {
      // Inquilino no debería poder listar; devolvemos vacío
      inquilinos = [];
    }

    res.json(inquilinos);
  } catch (error) {
    console.error("[getInquilinos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener inquilinos",
    });
  }
};

// ✅ Obtener un inquilino por ID
export const getInquilinoById = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const { id } = req.params;
    
    let where: any = { id: BigInt(id) };
    
    // Propietario: solo puede acceder si es dueño del inquilino o si está en sus contratos
    if (user.rol === "propietario") {
      where = {
        id: BigInt(id),
        OR: [
          { propietario_id: BigInt(user.propietarioId || user.userId) },
          {
            contratos: {
              some: {
                departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) },
              },
            },
          },
        ],
      };
    } else if (user.rol !== "admin") {
      // Inquilino no puede acceder
      return sendError(req, res, {
        status: 403,
        code: ERROR_CODES.AUTH_FORBIDDEN,
        message: "No autorizado",
      });
    }

    const inquilino = await prisma.inquilinos.findFirst({
      where,
      select: {
        id: true,
        nombre: true,
        apellido: true,
        dni: true,
        telefono: true,
        correo: true,
        direccion: true,
        usuario_id: true,
        propietario_id: true,
        activo: true,
      },
    });
    if (!inquilino) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Inquilino no encontrado",
      });
    }
    res.json(inquilino);
  } catch (error) {
    console.error("[getInquilinoById] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener inquilino",
    });
  }
};

// ✅ Crear un nuevo inquilino
export const createInquilino = async (req: AuthRequest, res: Response) => {
  try {
    const { nombre, apellido, dni, telefono, correo, direccion, activo } = req.body;

    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Validaciones básicas
    if (!nombre || !dni) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "nombre y dni son requeridos",
      });
    }

    // Propietario: crea inquilinos asociados a sí mismo (ownership)
    // Admin: puede asignar propietario_id explícito
    const propietario_id = user.rol === "propietario"
      ? BigInt(user.propietarioId || user.userId)
      : req.body?.propietario_id !== undefined && req.body?.propietario_id !== null
        ? BigInt(req.body.propietario_id)
        : null;

    if (user.rol === "admin" && (propietario_id === null || propietario_id === undefined)) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "propietario_id es requerido para admin",
      });
    }

    const nuevo = await prisma.inquilinos.create({
      data: {
        propietario_id: propietario_id as any,
        nombre: nombre.trim(),
        apellido: apellido?.trim() || null,
        dni: dni.trim(),
        telefono: telefono?.trim() || null,
        correo: correo?.trim() || null,
        direccion: direccion?.trim() || null,
        activo: activo !== undefined ? activo : true,
      } as any,
    });
    res.status(201).json(nuevo);
  } catch (error: any) {
    console.error("[createInquilino] error:", error);
    
    // Manejar errores de Prisma específicos
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        // Violación de constraint único
        const field = (error.meta?.target as any)?.[0] || "desconocido";
        return sendError(req, res, {
          status: 409,
          code: ERROR_CODES.CONFLICT_DUPLICATE,
          message: `Ya existe un inquilino con este ${field}`,
        });
      }
      if (error.code === "P2003") {
        // Foreign key constraint
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "El propietario especificado no existe",
        });
      }
    }
    
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al crear inquilino",
      details: error.message,
    });
  }
};

// ✅ Actualizar inquilino
export const updateInquilino = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, apellido, dni, telefono, correo, direccion, activo, propietario_id } = req.body;

    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    if (user.rol === "propietario") {
      // Propietario solo puede actualizar si es dueño o está en sus contratos
      const exists = await prisma.inquilinos.findFirst({
        where: {
          id: BigInt(id),
          OR: [
            { propietario_id: BigInt(user.propietarioId || user.userId) },
            {
              contratos: {
                some: {
                  departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) },
                },
              },
            },
          ],
        },
        select: { id: true },
      });
      if (!exists) {
        return sendError(req, res, {
          status: 403,
          code: ERROR_CODES.AUTH_FORBIDDEN,
        });
      }
    }

    // Solo admin puede cambiar el propietario
    if (propietario_id !== undefined && user.rol === "admin") {
      const current = await prisma.inquilinos.findUnique({
        where: { id: BigInt(id) },
        select: { propietario_id: true },
      });

      const currentPropId = current?.propietario_id ? String(current.propietario_id) : null;
      const newPropId = propietario_id ? String(propietario_id) : null;

      if (currentPropId !== newPropId) {
        const estadoActivo = await prisma.estados_contrato.findFirst({
          where: { nombre: "activo" },
          select: { id: true },
        });
        if (estadoActivo) {
          const contratosActivos = await prisma.contratos.count({
            where: { inquilino_id: BigInt(id), estado_id: estadoActivo.id },
          });
          if (contratosActivos > 0) {
            return sendError(req, res, {
              status: 409,
              code: ERROR_CODES.DEPENDENCY_CONFLICT,
              message: `No se puede cambiar el propietario: el inquilino tiene ${contratosActivos} contrato${contratosActivos > 1 ? "s" : ""} activo${contratosActivos > 1 ? "s" : ""}.`,
            });
          }
        }
      }
    }

    const data: any = {
      nombre,
      apellido,
      dni,
      telefono,
      correo,
      direccion,
      actualizado_en: new Date(),
    };

    if (activo !== undefined) data.activo = activo;

    if (propietario_id !== undefined && user.rol === "admin") {
      data.propietario_id = propietario_id ? BigInt(propietario_id) : null;
    }

    const actualizado = await prisma.inquilinos.update({
      where: { id: BigInt(id) },
      data,
    });
    res.json(actualizado);
  } catch (error) {
    console.error("[updateInquilino] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al actualizar inquilino",
    });
  }
};

// ✅ Eliminar inquilino
export const deleteInquilino = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = req.user;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    if (user.rol === "propietario") {
      // Propietario solo puede eliminar si es dueño o está en sus contratos
      const exists = await prisma.inquilinos.findFirst({
        where: {
          id: BigInt(id),
          OR: [
            { propietario_id: BigInt(user.propietarioId || user.userId) },
            {
              contratos: {
                some: {
                  departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) },
                },
              },
            },
          ],
        },
        select: { id: true },
      });
      if (!exists) {
        return sendError(req, res, {
          status: 403,
          code: ERROR_CODES.AUTH_FORBIDDEN,
        });
      }
    }

    await prisma.inquilinos.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Inquilino eliminado correctamente" });
  } catch (error) {
    console.error("[deleteInquilino] error:", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return sendError(req, res, {
        status: 409,
        code: ERROR_CODES.DEPENDENCY_CONFLICT,
        message: "No se puede eliminar el inquilino porque tiene contratos asociados.",
      });
    }
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al eliminar inquilino",
    });
  }
};

// ✅ Obtener inquilinos disponibles para crear usuario (incluyendo usuario_id)
export const getDisponiblesConUsuarioId = async (req: any, res: Response) => {
  try {
    const inquilinos = await prisma.inquilinos.findMany({
      select: {
        id: true,
        nombre: true,
        apellido: true,
        dni: true,
        correo: true,
        usuario_id: true,
      },
      orderBy: { nombre: "asc" },
    });
    res.json(inquilinos);
  } catch (error) {
    console.error("[getDisponiblesConUsuarioId] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener inquilinos",
    });
  }
};
