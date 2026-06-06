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

    const contrato = await prisma.contratos.findFirst({
      where: {
        estado: "activo",
        inquilinos: {
          usuario_id: BigInt(user.userId),
        },
      },
      orderBy: { fecha_inicio: "desc" },
      include: {
        departamentos: {
          include: { usuarios: true },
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

    const { usuario_id, nombre, direccion, descripcion, precio_mensual, estado } = req.body;

    const ownerId = usuario_id != null ? BigInt(usuario_id) : BigInt(user.userId);

    const departamento = await prisma.departamentos.create({
      data: {
        usuario_id: ownerId,
        nombre,
        direccion,
        descripcion,
        precio_mensual,
        estado: estado || "disponible",
      },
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

    const departamentos = await prisma.departamentos.findMany({
      where: user.rol === "propietario" ? { usuario_id: BigInt(user.userId) } : {},
      orderBy: { creado_en: "desc" },
      include: {
        usuarios: true,
        contratos: {
          where: { estado: "activo" },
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

    const departamento = await prisma.departamentos.findFirst({
      where: {
        id: BigInt(id),
        ...(user.rol === "propietario" ? { usuario_id: BigInt(user.userId) } : {}),
      },
      include: { usuarios: true },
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
    const { usuario_id, nombre, direccion, descripcion, precio_mensual, estado } = req.body;

    const { user } = req as AuthRequest;
    if (!user) return res.status(401).json({ message: "No token" });

    if (user.rol === "propietario") {
      const exists = await prisma.departamentos.findFirst({
        where: { id: BigInt(id), usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      if (!exists) return res.status(403).json({ message: "Sin permisos" });
    }

    const departamento = await prisma.departamentos.update({
      where: { id: BigInt(id) },
      data: {
        ...(usuario_id != null ? { usuario_id: BigInt(usuario_id) } : {}),
        nombre,
        direccion,
        descripcion,
        precio_mensual,
        estado,
      },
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
      const exists = await prisma.departamentos.findFirst({
        where: { id: BigInt(id), usuario_id: BigInt(user.userId) },
        select: { id: true },
      });
      if (!exists) return res.status(403).json({ message: "Sin permisos" });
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
