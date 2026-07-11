import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Iniciando seed...");

  // ---------- ROLES ----------
  const adminRole = await prisma.roles.upsert({
    where: { nombre: "admin" },
    update: {},
    create: {
      nombre: "admin",
      descripcion: "Administrador del sistema",
    },
  });

  // ---------- USUARIOS ----------
  const password_hash = await bcrypt.hash("123456", 10);
  const admin = await prisma.usuarios.upsert({
    where: { email: "admin@rentas.com" },
    update: {},
    create: {
      nombre: "Admin",
      email: "admin@rentas.com",
      password_hash,
      rol_id: adminRole.id,
    },
  });

  // ---------- ESTADOS DE PAGO ----------
  const estados = [
    { nombre: "pendiente", descripcion: "Pago pendiente", color_hex: "#FFA500", orden: 1 },
    { nombre: "pagado", descripcion: "Pago realizado", color_hex: "#28A745", orden: 2 },
    { nombre: "atrasado", descripcion: "Pago vencido", color_hex: "#DC3545", orden: 3 },
  ];

  for (const estado of estados) {
    await prisma.estados_pago.upsert({
      where: { nombre: estado.nombre },
      update: {},
      create: estado,
    });
  }

  // ---------- INQUILINOS ----------
  const inquilino = await prisma.inquilinos.upsert({
    where: { dni: "12345678" },
    update: {},
    create: {
      propietario_id: admin.id,
      nombre: "Juan",
      apellido: "Pérez",
      dni: "12345678",
      telefono: "987654321",
      correo: "juan.perez@example.com",
      direccion: "Av. Siempre Viva 123",
    } as any,
  });

  // ---------- DEPARTAMENTOS ----------
  // Get propietario for admin or create it
  let propietario = await prisma.propietarios.findFirst({
    where: { usuario_id: admin.id },
  });
  if (!propietario) {
    propietario = await prisma.propietarios.create({
      data: {
        nombre: admin.nombre,
        usuario_id: admin.id,
        creado_por: admin.id,
      },
    });
  }

  // Get estado_id for "disponible"
  const estadoDisponible = await prisma.estados_departamento.findFirst({
    where: { nombre: "disponible" },
  });

  const departamento = await prisma.departamentos.upsert({
    where: { id: 1 },
    update: {},
    create: {
      propietario_id: propietario.id,
      nombre: "Departamento 101",
      direccion: "Calle Falsa 123",
      descripcion: "Departamento amplio con vista al parque",
      precio_mensual: 1200.0,
      estado_id: estadoDisponible?.id || 1,
      creado_por: admin.id,
    },
  });

  console.log("✅ Seed completado");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Error en seed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
