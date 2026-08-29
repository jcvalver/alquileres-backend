import { Request, Response } from "express";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";
import { AuthRequest, UserRole } from "../middlewares/auth";

function contratosScopeWhere(rol: UserRole, userId: string, propietarioId?: string | null) {
  const userIdBig = BigInt(userId);
  if (rol === "admin") return {};
  if (rol === "propietario") {
    // Usar propietarioId si está disponible, sino userId
    const propIdBig = propietarioId ? BigInt(propietarioId) : userIdBig;
    return {
      inquilinos: {
        propietario_id: propIdBig,
      },
    };
  }
  // inquilino: ve su historial por su cuenta (inquilinos.usuario_id)
  return {
    inquilinos: {
      usuario_id: userIdBig,
    },
  };
}

// Ordena contratos: primero los activos (más recientes primero), luego los demás (más recientes primero)
// Expects contratos to include estados_contrato relation
function sortContratosByEstadoYFecha(contratos: any[]) {
  return contratos.sort((a, b) => {
    const estadoA = a.estados_contrato?.nombre || "";
    const estadoB = b.estados_contrato?.nombre || "";
    const pa = estadoA === "activo" ? 0 : 1;
    const pb = estadoB === "activo" ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const ta = a.creado_en ? new Date(a.creado_en).getTime() : 0;
    const tb = b.creado_en ? new Date(b.creado_en).getTime() : 0;
    return tb - ta; // más recientes primero
  });
}

// ✅ Obtener todos los contratos (incluye inquilino y departamento)
export const getContratos = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const contratos = await prisma.contratos.findMany({
      where: contratosScopeWhere(user.rol, user.userId, user.propietarioId),
      include: {
        departamentos: true,
        inquilinos: true,
        estados_contrato: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener contratos",
    });
  }
};

// ✅ Obtener contrato por ID
export const getContratoById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // findUnique no permite filtrar por relaciones, así que verificamos scope con findFirst
    const contrato = await prisma.contratos.findFirst({
      where: {
        id: BigInt(id),
        ...contratosScopeWhere(user.rol, user.userId, user.propietarioId),
      },
      include: { departamentos: true, inquilinos: true, estados_contrato: true },
    });

    if (!contrato) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Contrato no encontrado",
      });
    }
    res.json(contrato);
  } catch (error) {
    console.error("[getContratoById] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener contrato",
    });
  }
};

// ✅ Crear contrato
export const createContrato = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const { departamento_id, inquilino_id, fecha_inicio, fecha_fin, monto_mensual, dia_vencimiento } = req.body;

    // Get propietario_id from inquilino or departamento ownership
    let propietario_id: bigint | null = null;
    const inquilino = await prisma.inquilinos.findFirst({
      where: { id: BigInt(inquilino_id) },
      select: { propietario_id: true },
    });
    if (inquilino) propietario_id = inquilino.propietario_id;

    // propietario: solo puede crear contratos sobre departamentos propios
    if (user.rol === "propietario") {
      const propId = user.propietarioId ? BigInt(user.propietarioId) : null;
      if (propId) {
        const dep = await prisma.departamentos.findFirst({
          where: { id: BigInt(departamento_id), propietario_id: propId },
          select: { id: true },
        });
        if (!dep) {
          return sendError(req, res, {
            status: 403,
            code: ERROR_CODES.AUTH_FORBIDDEN,
          });
        }
      } else {
        // Fallback: buscar propietario si el token no lo tiene
        const prop = await prisma.propietarios.findFirst({
          where: { usuario_id: BigInt(user.userId) },
          select: { id: true },
        });
        if (prop) {
          const dep = await prisma.departamentos.findFirst({
            where: { id: BigInt(departamento_id), propietario_id: prop.id },
            select: { id: true },
          });
          if (!dep) {
            return sendError(req, res, {
              status: 403,
              code: ERROR_CODES.AUTH_FORBIDDEN,
            });
          }
        }
      }
    }

    // Get default estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const nuevo = await prisma.contratos.create({
      data: {
        departamento_id: BigInt(departamento_id),
        inquilino_id: BigInt(inquilino_id),
        propietario_id,
        // Parse date as YYYY-MM-DD string, assuming it's already a date-only format
        // new Date("YYYY-MM-DD") in JavaScript interprets as UTC midnight
        fecha_inicio: new Date(`${fecha_inicio}T00:00:00Z`),
        fecha_fin: fecha_fin ? new Date(`${fecha_fin}T00:00:00Z`) : null,
        monto_mensual,
        dia_vencimiento: dia_vencimiento || 5,
        estado_id: estadoActivo?.id || 1, // Default to first estado if not found
        creado_por: BigInt(user.userId),
      },
      include: { departamentos: true, inquilinos: true, estados_contrato: true },
    });

    res.status(201).json(nuevo);
  } catch (error) {
    console.error("[createContrato] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al crear contrato",
    });
  }
};

// ✅ Actualizar contrato
export const updateContrato = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { fecha_inicio, fecha_fin, monto_mensual, dia_vencimiento, estado } = req.body;

    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Propietario: solo puede actualizar contratos de sus departamentos
    if (user.rol === "propietario") {
      const exists = await prisma.contratos.findFirst({
        where: {
          id: BigInt(id),
          ...contratosScopeWhere(user.rol, user.userId),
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

    const updateData: any = {
      fecha_inicio: fecha_inicio ? new Date(`${fecha_inicio}T00:00:00Z`) : undefined,
      fecha_fin: fecha_fin ? new Date(`${fecha_fin}T00:00:00Z`) : undefined,
      monto_mensual,
      dia_vencimiento,
      actualizado_en: new Date(),
    };

    if (estado) {
      const estadoRecord = await prisma.estados_contrato.findFirst({
        where: { nombre: estado?.toLowerCase() },
        select: { id: true },
      });
      if (estadoRecord) {
        updateData.estado_id = estadoRecord.id;
      }
    }

    const actualizado = await prisma.contratos.update({
      where: { id: BigInt(id) },
      data: updateData,
      include: { departamentos: true, inquilinos: true, estados_contrato: true },
    });

    res.json(actualizado);
  } catch (error) {
    console.error("[updateContrato] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al actualizar contrato",
    });
  }
};

// ✅ Eliminar contrato
export const deleteContrato = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    if (user.rol === "propietario") {
      const exists = await prisma.contratos.findFirst({
        where: {
          id: BigInt(id),
          ...contratosScopeWhere(user.rol, user.userId),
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

    await prisma.contratos.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Contrato eliminado correctamente" });
  } catch (error) {
    console.error("[deleteContrato] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al eliminar contrato",
    });
  }
};

// ✅ Contratos vigentes (fecha_fin nula o mayor a hoy)
export const getContratosVigentes = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();

    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Get estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const contratos = await prisma.contratos.findMany({
      where: {
        OR: [
          { fecha_fin: null },
          { fecha_fin: { gte: hoy } },
        ],
        estado_id: estadoActivo?.id,
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: {
        inquilinos: true,
        departamentos: true,
        estados_contrato: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratosVigentes] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener contratos vigentes",
    });
  }
};

// ✅ Contratos vencidos (fecha_fin < hoy o estado != activo)
export const getContratosVencidos = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();

    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Get estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const contratos = await prisma.contratos.findMany({
      where: {
        OR: [
          { fecha_fin: { lt: hoy } },
          { estado_id: { not: estadoActivo?.id } },
        ],
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: {
        inquilinos: true,
        departamentos: true,
        estados_contrato: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratosVencidos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener contratos vencidos",
    });
  }
};

// ✅ Contratos próximos a vencer (ej. dentro de 30 días)
export const getContratosPorVencer = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();
    const limite = new Date();
    limite.setDate(hoy.getDate() + 30);

    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    // Get estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const contratos = await prisma.contratos.findMany({
      where: {
        fecha_fin: {
          gte: hoy,
          lte: limite,
        },
        estado_id: estadoActivo?.id,
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: {
        inquilinos: true,
        departamentos: true,
        estados_contrato: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratosPorVencer] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener contratos próximos a vencer",
    });
  }
};

// ✅ Resumen de contratos (activos, vencidos, total)
export const getResumenContratos = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();

    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const scope = contratosScopeWhere(user.rol, user.userId);

    // Get estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const activos = await prisma.contratos.count({
      where: {
        OR: [
          { fecha_fin: null },
          { fecha_fin: { gte: hoy } },
        ],
        estado_id: estadoActivo?.id,
        ...scope,
      },
    });

    const vencidos = await prisma.contratos.count({
      where: {
        OR: [
          { fecha_fin: { lt: hoy } },
          { estado_id: { not: estadoActivo?.id } },
        ],
        ...scope,
      },
    });

    const total = await prisma.contratos.count({ where: scope });

    res.json({ total, activos, vencidos });
  } catch (error) {
    console.error("[getResumenContratos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al generar resumen de contratos",
    });
  }
};

