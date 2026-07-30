import { Request, Response } from "express";
import bcrypt from "bcrypt";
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
      },
      orderBy: { creado_en: "desc" },
    });
    
    // Normalizar respuesta para que tenga `rol` en lugar de `roles.nombre`
    const normalized = users.map((u: typeof users[0]) => ({
      ...u,
      rol: u.roles?.nombre || "PROPIETARIO",
    }));
    
    res.json(normalized);
  } catch (error: any) {
    console.error("[getUsers] error:", error);
    res.status(500).json({ error: "Error al obtener usuarios" });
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
      },
    });

    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });

    res.json({
      ...user,
      rol: user.roles?.nombre || "PROPIETARIO",
    });
  } catch (error: any) {
    console.error("[getUserById] error:", error);
    res.status(500).json({ error: "Error al obtener usuario" });
  }
};

// ✅ Actualizar usuario
export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, email, rol, password, inquilino_id, propietario_id, activo } = req.body;

    // Validaciones
    if (nombre && String(nombre).trim().length === 0) {
      return res.status(400).json({ error: "El nombre no puede estar vacío" });
    }
    if (email && String(email).trim().length === 0) {
      return res.status(400).json({ error: "El email no puede estar vacío" });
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
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const data: any = {};
    
    if (nombre !== undefined) data.nombre = nombre;
    if (email !== undefined) data.email = email;
    if (activo !== undefined) data.activo = activo;
    
    data.actualizado_en = new Date();

    let nuevoRol = currentUser.roles?.nombre;

    if (rol) {
      // Buscar el rol por nombre (en mayúsculas)
      const roleObj = await prisma.roles.findFirst({
        where: { nombre: String(rol).toUpperCase() },
      });
      if (!roleObj) {
        return res.status(400).json({ error: "Rol inválido" });
      }
      data.rol_id = roleObj.id;
      nuevoRol = roleObj.nombre;

      // Si el rol cambió, limpiar vínculos anteriores
      if (nuevoRol !== currentUser.roles?.nombre) {
        // Limpiar inquilino anterior si existía
        if (currentUser.inquilinos_inquilinos_usuario_idTousuarios?.id) {
          await prisma.inquilinos.update({
            where: { id: currentUser.inquilinos_inquilinos_usuario_idTousuarios.id },
            data: { usuario_id: null },
          });
        }
        // Limpiar propietario anterior si existía
        if (currentUser.propietarios_propietarios_usuario_idTousuarios?.id) {
          await prisma.propietarios.update({
            where: { id: currentUser.propietarios_propietarios_usuario_idTousuarios.id },
            data: { usuario_id: null },
          });
        }
      }
    }

    if (password) {
      // Validar contraseña fuerte
      const validation = validateStrongPassword(password);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error });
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

    // Establecer nuevos vínculos según el rol
    if (updated.roles?.nombre === "INQUILINO" && inquilino_id) {
      await prisma.inquilinos.update({
        where: { id: BigInt(inquilino_id) },
        data: { usuario_id: BigInt(id) },
      });
    }

    if (updated.roles?.nombre === "PROPIETARIO" && propietario_id) {
      await prisma.propietarios.update({
        where: { id: BigInt(propietario_id) },
        data: { usuario_id: BigInt(id) },
      });
    }

    res.json({
      ...updated,
      rol: updated.roles?.nombre || "PROPIETARIO",
    });
  } catch (error: any) {
    console.error("[updateUser] error:", error);
    
    if (error?.code === "P2002") {
        // Duplicado único: nombre o email
        const target = error.meta?.target as string[] | undefined;
        if (target && target.includes("nombre")) {
          return res.status(409).json({ error: "Este nombre de usuario ya está registrado" });
        } else if (target && target.includes("email")) {
          return res.status(409).json({ error: "Ya existe un usuario con ese email" });
        }
        return res.status(409).json({ error: "Este registro ya existe" });
      }
      if (error.code === "P2025") {
        // Usuario no encontrado
        return res.status(404).json({ error: "Usuario no encontrado" });
      }
      if (error.code === "P2003") {
        // Foreign key error
        return res.status(400).json({ error: "El inquilino o propietario especificado no existe" });
      }
    
    res.status(500).json({ error: "Error al actualizar usuario", details: error.message });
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
        return res.status(404).json({ error: "Usuario no encontrado" });
      }
      if (error.code === "P2003") {
        // Constraint de usuario referenciado en otras tablas
        return res.status(409).json({ error: "No se puede eliminar el usuario porque está referenciado en otras tablas" });
      }
    
    res.status(500).json({ error: "Error al eliminar usuario" });
  }
};
