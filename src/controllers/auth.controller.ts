import { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";
import { JwtUser } from "../middlewares/auth";

export async function register(req: Request, res: Response) {
  try {
    const { nombre, email, password, rol, inquilino_id } = req.body;
    const existing = await prisma.usuarios.findUnique({ where: { email }});
    if (existing) return res.status(400).json({ message: "Email ya registrado" });

    // If Authorization is present and valid, allow admin to set rol.
    // Otherwise treat as public self-registration with restricted defaults.
    let requestedRol = (rol as string | undefined)?.toLowerCase();
    let effectiveRol: string = "propietario";

    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      try {
        const secret = process.env.JWT_SECRET as string;
        const payload = jwt.verify(token, secret) as JwtUser;
        if (payload?.rol === "admin") {
          // admin can create users with any role
          if (requestedRol === "admin" || requestedRol === "propietario" || requestedRol === "inquilino") {
            effectiveRol = requestedRol;
          }
        }
      } catch {
        // ignore invalid token, fallback to public behavior
      }
    }

    // Public register cannot create admin.
    if (!authHeader && requestedRol === "admin") {
      effectiveRol = "propietario";
    }

    // Get role_id from role name
    const roleRecord = await prisma.roles.findUnique({
      where: { nombre: effectiveRol.toUpperCase() },
    });
    if (!roleRecord) {
      return res.status(400).json({ message: `Rol inválido: ${effectiveRol}` });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const user = await prisma.usuarios.create({
      data: {
        nombre,
        email,
        password_hash,
        rol_id: roleRecord.id,
      },
    });

    // Optional linkage: if admin creates an inquilino user, allow providing inquilino_id to link.
    if (effectiveRol === "inquilino" && inquilino_id) {
      await prisma.inquilinos.update({
        where: { id: BigInt(inquilino_id) },
        data: { usuario_id: user.id },
      });
    }

    res.status(201).json({
      id: String(user.id),
      nombre: user.nombre,
      email: user.email,
      rol: effectiveRol,
    });
  } catch (error: any) {
    console.error("Error en registro:", error);
    res.status(500).json({ message: error.message, stack: error.stack });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;
    const user = await prisma.usuarios.findUnique({
      where: { email },
      include: {
        roles: true,
        inquilinos_inquilinos_usuario_idTousuarios: true,
        propietarios_propietarios_usuario_idTousuarios: true,
      },
    });
    if (!user) return res.status(401).json({ message: "Credenciales inválidas" });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ message: "Credenciales inválidas" });

    // Get role name (normalize to lowercase for JWT, stored as UPPERCASE in DB)
    const rolNombre = (user.roles?.nombre || "PROPIETARIO").toLowerCase();

    // Get associated business entities based on role
    let inquilinoId: string | null = null;
    let propietarioId: string | null = null;

    if (user.inquilinos_inquilinos_usuario_idTousuarios) {
      inquilinoId = String(user.inquilinos_inquilinos_usuario_idTousuarios.id);
    }

    if (user.propietarios_propietarios_usuario_idTousuarios) {
      propietarioId = String(user.propietarios_propietarios_usuario_idTousuarios.id);
    }

    const secret = process.env.JWT_SECRET as string;
    const token = jwt.sign(
      {
        userId: String(user.id),
        email: user.email,
        rol: rolNombre,
        inquilinoId,
        propietarioId,
      },
      secret,
      { expiresIn: "8h" }
    );

    res.json({
      token,
      user: {
        id: String(user.id),
        nombre: user.nombre,
        email: user.email,
        rol: rolNombre,
        inquilinoId,
        propietarioId,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err });
  }
}
