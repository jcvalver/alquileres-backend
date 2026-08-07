import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { AuthRequest } from "../middlewares/auth";

// Obtener el departamento actual del inquilino (vía contrato activo)
export const getMiDepartamentoActual = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });
    if (user.rol !== "inquilino") return res.status(403).json({ message: "Sin permisos" });

    // Get estado_id for "activo" contratos
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const contrato = await prisma.contratos.findFirst({
      where: {
        estado_id: estadoActivo?.id,
        inquilinos: {
          usuario_id: BigInt(user.userId),
        },
      },
      orderBy: { fecha_inicio: "desc" },
      include: {
        departamentos: {
          include: { propietarios: true },
        },
      },
    });

    if (!contrato?.departamentos) {
      return res.status(404).json({ message: "No tenés un contrato activo" });
    }

    return res.json(contrato.departamentos);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Error al obtener departamento actual" });
  }
};

// Crear departamento
export const createDepartamento = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    const { propietario_id, nombre, direccion, descripcion, precio_mensual, estado } = req.body;

    // Resolve propietario_id: if provided use it, else use current user
    let ownerId: bigint | null = propietario_id ? BigInt(propietario_id) : null;
    if (!ownerId && user.rol === "propietario") {
      // Get propietario_id for current user
      const prop = await prisma.propietarios.findFirst({
        where: { usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      ownerId = prop?.id || null;
    }

    if (!ownerId) {
      return res.status(400).json({ error: "propietario_id es requerido" });
    }

    // Resolve estado_id: use provided estado string to find id, default to "disponible"
    const estadoNombre = estado || "disponible";
    const estadoRecord = await prisma.estados_departamento.findFirst({
      where: { nombre: estadoNombre?.toLowerCase() },
      select: { id: true },
    });
    if (!estadoRecord) {
      return res.status(400).json({ error: `Estado '${estadoNombre}' no encontrado` });
    }

    const departamento = await prisma.departamentos.create({
      data: {
        propietario_id: ownerId,
        nombre,
        direccion,
        descripcion,
        precio_mensual,
        estado_id: estadoRecord.id,
        creado_por: BigInt(user.userId),
      },
      include: { propietarios: true, estados_departamento: true },
    });

    res.json(departamento);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al crear departamento" });
  }
};

// Listar departamentos
export const getDepartamentos = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    let where: any = {};
    if (user.rol === "propietario") {
      // Usar propietarioId del token si está disponible, sino buscar
      if (user.propietarioId) {
        where.propietario_id = BigInt(user.propietarioId);
      } else {
        // Fallback: buscar propietario si el token no lo tiene
        const prop = await prisma.propietarios.findFirst({
          where: { usuario_id: BigInt(user.userId) },
          select: { id: true },
        });
        if (prop) {
          where.propietario_id = prop.id;
        }
      }
    }

    // Get estado_id for "activo" contratos
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
      select: { id: true },
    });

    const departamentos = await prisma.departamentos.findMany({
      where,
      orderBy: { creado_en: "desc" },
      include: {
        propietarios: true,
        estados_departamento: true,
        contratos: {
          where: estadoActivo?.id ? { estado_id: estadoActivo.id } : {},
          select: { id: true },
          take: 1,
        },
      },
    });

    const result = departamentos.map((dep) => ({
      ...dep,
      tiene_contrato_activo: dep.contratos.length > 0,
    }));

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al listar departamentos" });
  }
};

// Obtener por ID
export const getDepartamentoById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    let where: any = { id: BigInt(id) };
    if (user.rol === "propietario") {
      const prop = await prisma.propietarios.findFirst({
        where: { usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      if (prop) {
        where.propietario_id = prop.id;
      }
    }

    const departamento = await prisma.departamentos.findFirst({
      where,
      include: { propietarios: true, estados_departamento: true },
    });

    if (!departamento) {
      return res.status(404).json({ error: "Departamento no encontrado" });
    }

    res.json(departamento);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener departamento" });
  }
};

// Actualizar departamento
export const updateDepartamento = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { propietario_id, nombre, direccion, descripcion, precio_mensual, estado } = req.body;

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    if (user.rol === "propietario") {
      const prop = await prisma.propietarios.findFirst({
        where: { usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      if (prop) {
        const exists = await prisma.departamentos.findFirst({
          where: { id: BigInt(id), propietario_id: prop.id },
          select: { id: true },
        });
        if (!exists) return res.status(403).json({ message: "Sin permisos" });
      }
    }

    const updateData: any = { nombre, direccion, descripcion, precio_mensual };

    if (propietario_id) {
      updateData.propietario_id = BigInt(propietario_id);
    }

    if (estado) {
      const estadoRecord = await prisma.estados_departamento.findFirst({
        where: { nombre: estado?.toLowerCase() },
        select: { id: true },
      });
      if (estadoRecord) {
        updateData.estado_id = estadoRecord.id;
      }
    }

    const departamento = await prisma.departamentos.update({
      where: { id: BigInt(id) },
      data: updateData,
      include: { propietarios: true, estados_departamento: true },
    });

    res.json(departamento);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al actualizar departamento" });
  }
};

// Eliminar departamento
export const deleteDepartamento = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    if (user.rol === "propietario") {
      const prop = await prisma.propietarios.findFirst({
        where: { usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      if (prop) {
        const exists = await prisma.departamentos.findFirst({
          where: { id: BigInt(id), propietario_id: prop.id },
          select: { id: true },
        });
        if (!exists) return res.status(403).json({ message: "Sin permisos" });
      }
    }

    await prisma.departamentos.delete({
      where: { id: BigInt(id) },
    });

    res.json({ message: "Departamento eliminado correctamente" });
  } catch (error) {
    console.error("[deleteDepartamento] error:", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return res.status(409).json({ error: "No se puede eliminar el departamento porque tiene contratos asociados." });
    }
    res.status(500).json({ error: "Error al eliminar departamento" });
  }
};

