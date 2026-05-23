import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { prisma } from "../prisma";

// Obtener todos los usuarios
export const getUsers = async (_req: Request, res: Response) => {
  try {
    const users = await prisma.usuarios.findMany({
      select: {
        id: true,
        nombre: true,
        email: true,
        rol: true,
      },
    });
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Obtener usuario por ID
export const getUserById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = await prisma.usuarios.findUnique({
      where: { id: BigInt(id) },
      select: {
        id: true,
        nombre: true,
        email: true,
        rol: true,
      },
    });

    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

    res.json(user);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Actualizar usuario
export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, email, rol, password, inquilino_id } = req.body;

    const data: any = {
      nombre,
      email,
    };

    if (rol) {
      const r = String(rol).toLowerCase();
      if (!["admin", "propietario", "inquilino"].includes(r)) {
        return res.status(400).json({ message: "Rol inválido" });
      }
      data.rol = r;
    }

    if (password) {
      data.password_hash = await bcrypt.hash(String(password), 10);
    }

    const updated = await prisma.usuarios.update({
      where: { id: BigInt(id) },
      data,
      select: {
        id: true,
        nombre: true,
        email: true,
        rol: true,
      },
    });

    // Optional linkage management: set usuario_id on inquilinos record
    // If rol is inquilino and inquilino_id provided, link it.
    if (updated.rol === "inquilino" && inquilino_id) {
      await prisma.inquilinos.update({
        where: { id: BigInt(inquilino_id) },
        data: { usuario_id: BigInt(id) },
      });
    }

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Eliminar usuario
export const deleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.usuarios.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Usuario eliminado correctamente" });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};
