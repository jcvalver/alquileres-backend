import { Response } from "express";
import { prisma } from "../prisma";
import { AuthRequest } from "../middlewares/auth";

// ✅ Obtener todos los propietarios
export const getPropietarios = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "No token" });

    // Solo ADMIN puede listar propietarios
    if (user.rol !== "admin") {
      return res.status(403).json({ message: "Sin permisos" });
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
    res.status(500).json({ error: "Error al obtener propietarios" });
  }
};

// ✅ Obtener un propietario por ID
export const getPropietarioById = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "No token" });

    // Solo ADMIN puede ver propietarios individuales
    if (user.rol !== "admin") {
      return res.status(403).json({ message: "Sin permisos" });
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
      return res.status(404).json({ error: "Propietario no encontrado" });
    }
    res.json(propietario);
  } catch (error) {
    console.error("[getPropietarioById] error:", error);
    res.status(500).json({ error: "Error al obtener propietario" });
  }
};

// ✅ Crear un nuevo propietario
export const createPropietario = async (req: AuthRequest, res: Response) => {
  try {
    const { nombre, dni, telefono, correo, activo } = req.body;

    const user = req.user;
    if (!user) return res.status(401).json({ message: "No token" });

    // Solo ADMIN puede crear propietarios
    if (user.rol !== "admin") {
      return res.status(403).json({ message: "Sin permisos" });
    }

    // Validar campos requeridos
    if (!nombre) {
      return res.status(400).json({ error: "El nombre es requerido" });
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
    res.status(500).json({ error: "Error al crear propietario" });
  }
};

// ✅ Actualizar propietario
export const updatePropietario = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, dni, telefono, correo, activo } = req.body;

    const user = req.user;
    if (!user) return res.status(401).json({ message: "No token" });

    // Solo ADMIN puede actualizar propietarios
    if (user.rol !== "admin") {
      return res.status(403).json({ message: "Sin permisos" });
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
    res.status(500).json({ error: "Error al actualizar propietario" });
  }
};

// ✅ Eliminar propietario
export const deletePropietario = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = req.user;
    if (!user) return res.status(401).json({ message: "No token" });

    // Solo ADMIN puede eliminar propietarios
    if (user.rol !== "admin") {
      return res.status(403).json({ message: "Sin permisos" });
    }

    await prisma.propietarios.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Propietario eliminado correctamente" });
  } catch (error: any) {
    console.error("[deletePropietario] error:", error);
    if (error?.code === "P2003") {
      return res.status(409).json({ error: "No se puede eliminar el propietario porque tiene departamentos o contratos asociados." });
    }
    res.status(500).json({ error: "Error al eliminar propietario" });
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
    res.status(500).json({ error: "Error al obtener propietarios disponibles" });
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
    res.status(500).json({ error: "Error al obtener propietarios" });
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
    res.status(500).json({ error: "Error al obtener propietarios" });
  }
};
