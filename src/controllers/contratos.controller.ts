import { Request, Response } from "express";
import { prisma } from "../prisma";
import { AuthRequest, UserRole } from "../middlewares/auth";

function contratosScopeWhere(rol: UserRole, userId: string) {
  const userIdBig = BigInt(userId);
  if (rol === "admin") return {};
  if (rol === "propietario") {
    return {
      // ownership del contrato por el dueño del inquilino
      inquilinos: {
        propietario_id: userIdBig,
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
function sortContratosByEstadoYFecha(contratos: any[]) {
  return contratos.sort((a, b) => {
    const pa = a.estado === "activo" ? 0 : 1;
    const pb = b.estado === "activo" ? 0 : 1;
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
    if (!user) return res.status(401).json({ message: "No token" });

    const contratos = await prisma.contratos.findMany({
      where: contratosScopeWhere(user.rol, user.userId),
      include: {
        departamentos: true,
        inquilinos: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratos] error:", error);
    res.status(500).json({ error: "Error al obtener contratos" });
  }
};

// ✅ Obtener contrato por ID
export const getContratoById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    // findUnique no permite filtrar por relaciones, así que verificamos scope con findFirst
    const contrato = await prisma.contratos.findFirst({
      where: {
        id: BigInt(id),
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: { departamentos: true, inquilinos: true },
    });

    if (!contrato) {
      return res.status(404).json({ error: "Contrato no encontrado" });
    }
    res.json(contrato);
  } catch (error) {
    console.error("[getContratoById] error:", error);
    res.status(500).json({ error: "Error al obtener contrato" });
  }
};

// ✅ Crear contrato
export const createContrato = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    const { departamento_id, inquilino_id, fecha_inicio, fecha_fin, monto_mensual, dia_vencimiento } = req.body;

    // propietario: solo puede crear contratos sobre departamentos propios
    if (user.rol === "propietario") {
      const dep = await prisma.departamentos.findFirst({
        where: { id: BigInt(departamento_id), usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      if (!dep) return res.status(403).json({ message: "Sin permisos" });
    }

    const nuevo = await prisma.contratos.create({
      data: {
        departamento_id: BigInt(departamento_id),
        inquilino_id: BigInt(inquilino_id),
        fecha_inicio: new Date(fecha_inicio),
        fecha_fin: fecha_fin ? new Date(fecha_fin) : null,
        monto_mensual,
        dia_vencimiento: dia_vencimiento || 5,
      },
    });

    res.status(201).json(nuevo);
  } catch (error) {
    console.error("[createContrato] error:", error);
    res.status(500).json({ error: "Error al crear contrato" });
  }
};

// ✅ Actualizar contrato
export const updateContrato = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { fecha_inicio, fecha_fin, monto_mensual, dia_vencimiento, estado } = req.body;

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    // Propietario: solo puede actualizar contratos de sus departamentos
    if (user.rol === "propietario") {
      const exists = await prisma.contratos.findFirst({
        where: {
          id: BigInt(id),
          ...contratosScopeWhere(user.rol, user.userId),
        },
        select: { id: true },
      });
      if (!exists) return res.status(403).json({ message: "Sin permisos" });
    }

    const actualizado = await prisma.contratos.update({
      where: { id: BigInt(id) },
      data: {
        fecha_inicio: fecha_inicio ? new Date(fecha_inicio) : undefined,
        fecha_fin: fecha_fin ? new Date(fecha_fin) : undefined,
        monto_mensual,
        dia_vencimiento,
        estado,
        actualizado_en: new Date(),
      },
    });

    res.json(actualizado);
  } catch (error) {
    console.error("[updateContrato] error:", error);
    res.status(500).json({ error: "Error al actualizar contrato" });
  }
};

// ✅ Eliminar contrato
export const deleteContrato = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    if (user.rol === "propietario") {
      const exists = await prisma.contratos.findFirst({
        where: {
          id: BigInt(id),
          ...contratosScopeWhere(user.rol, user.userId),
        },
        select: { id: true },
      });
      if (!exists) return res.status(403).json({ message: "Sin permisos" });
    }

    await prisma.contratos.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Contrato eliminado correctamente" });
  } catch (error) {
    console.error("[deleteContrato] error:", error);
    res.status(500).json({ error: "Error al eliminar contrato" });
  }
};

// ✅ Contratos vigentes (fecha_fin nula o mayor a hoy)
export const getContratosVigentes = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    const contratos = await prisma.contratos.findMany({
      where: {
        OR: [
          { fecha_fin: null },
          { fecha_fin: { gte: hoy } },
        ],
        estado: "activo",
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: {
        inquilinos: true,
        departamentos: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratosVigentes] error:", error);
    res.status(500).json({ error: "Error al obtener contratos vigentes" });
  }
};

// ✅ Contratos vencidos (fecha_fin < hoy o estado != activo)
export const getContratosVencidos = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    const contratos = await prisma.contratos.findMany({
      where: {
        OR: [
          { fecha_fin: { lt: hoy } },
          { estado: { not: "activo" } },
        ],
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: {
        inquilinos: true,
        departamentos: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratosVencidos] error:", error);
    res.status(500).json({ error: "Error al obtener contratos vencidos" });
  }
};

// ✅ Contratos próximos a vencer (ej. dentro de 30 días)
export const getContratosPorVencer = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();
    const limite = new Date();
    limite.setDate(hoy.getDate() + 30);

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    const contratos = await prisma.contratos.findMany({
      where: {
        fecha_fin: {
          gte: hoy,
          lte: limite,
        },
        estado: "activo",
        ...contratosScopeWhere(user.rol, user.userId),
      },
      include: {
        inquilinos: true,
        departamentos: true,
      },
    });
    const ordenados = sortContratosByEstadoYFecha(contratos);
    res.json(ordenados);
  } catch (error) {
    console.error("[getContratosPorVencer] error:", error);
    res.status(500).json({ error: "Error al obtener contratos próximos a vencer" });
  }
};

// ✅ Resumen de contratos (activos, vencidos, total)
export const getResumenContratos = async (req: Request, res: Response) => {
  try {
    const hoy = new Date();

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    const scope = contratosScopeWhere(user.rol, user.userId);

    const activos = await prisma.contratos.count({
      where: {
        OR: [
          { fecha_fin: null },
          { fecha_fin: { gte: hoy } },
        ],
        estado: "activo",
        ...scope,
      },
    });

    const vencidos = await prisma.contratos.count({
      where: {
        OR: [
          { fecha_fin: { lt: hoy } },
          { estado: { not: "activo" } },
        ],
        ...scope,
      },
    });

    const total = await prisma.contratos.count({ where: scope });

    res.json({ total, activos, vencidos });
  } catch (error) {
    console.error("[getResumenContratos] error:", error);
    res.status(500).json({ error: "Error al generar resumen de contratos" });
  }
};
