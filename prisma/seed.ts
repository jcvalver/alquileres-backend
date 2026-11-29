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

  // ---------- CATALOGOS ----------
  const estadosPago = [
    { nombre: "pendiente", descripcion: "Pago aún no realizado",    color_hex: "#FFA500", orden: 1 },
    { nombre: "pagado",    descripcion: "Pago realizado con éxito", color_hex: "#28A745", orden: 2 },
    { nombre: "atrasado",  descripcion: "Pago vencido sin realizar", color_hex: "#DC3545", orden: 3 },
  ];
  for (const e of estadosPago) {
    await prisma.estados_pago.upsert({ where: { nombre: e.nombre }, update: {}, create: e });
  }

  const estadosDepartamento = [
    { nombre: "disponible",    descripcion: "Departamento disponible para arrendar", color_hex: "#28A745", orden: 1 },
    { nombre: "ocupado",       descripcion: "Departamento con contrato activo",       color_hex: "#007BFF", orden: 2 },
    { nombre: "mantenimiento", descripcion: "Departamento en mantenimiento",           color_hex: "#FFC107", orden: 3 },
    { nombre: "inactivo",      descripcion: "Departamento dado de baja del sistema",  color_hex: "#DC3545", orden: 4 },
  ];
  for (const e of estadosDepartamento) {
    await prisma.estados_departamento.upsert({ where: { nombre: e.nombre }, update: {}, create: e });
  }

  const estadosContrato = [
    { nombre: "activo",     descripcion: "Contrato vigente",            color_hex: "#28A745", orden: 1 },
    { nombre: "vencido",    descripcion: "Contrato con fecha expirada", color_hex: "#FFA500", orden: 2 },
    { nombre: "finalizado", descripcion: "Contrato terminado",          color_hex: "#6C757D", orden: 3 },
  ];
  for (const e of estadosContrato) {
    await prisma.estados_contrato.upsert({ where: { nombre: e.nombre }, update: {}, create: e });
  }

  const tiposPago = [
    { nombre: "Alquiler",      descripcion: "Pago mensual de renta" },
    { nombre: "Mantenimiento", descripcion: "Cuota de mantenimiento del inmueble" },
    { nombre: "Servicios",     descripcion: "Servicios básicos incluidos" },
    { nombre: "Multa",         descripcion: "Penalidad por incumplimiento" },
    { nombre: "Garantía",      descripcion: "Depósito en garantía" },
  ];
  for (const t of tiposPago) {
    await prisma.tipos_pago.upsert({ where: { nombre: t.nombre }, update: {}, create: t });
  }

  // ---------- PROPIETARIO ----------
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

  // ---------- INQUILINOS ----------
  const inquilino = await prisma.inquilinos.upsert({
    where: { dni: "12345678" },
    update: {},
    create: {
      propietario_id: propietario.id,
      nombre: "Juan",
      apellido: "Pérez",
      dni: "12345678",
      telefono: "987654321",
      correo: "juan.perez@example.com",
      direccion: "Av. Siempre Viva 123",
    },
  });

  // ---------- DEPARTAMENTOS ----------

  // Get estado_id for "disponible"
  const estadoDisponible = await prisma.estados_departamento.findFirst({
    where: { nombre: "disponible" },
  });
  if (!estadoDisponible) throw new Error("Estado 'disponible' no encontrado");

  const departamento = await prisma.departamentos.upsert({
    where: { id: 1 },
    update: {},
    create: {
      propietario_id: propietario.id,
      nombre: "Departamento 101",
      direccion: "Calle Falsa 123",
      descripcion: "Departamento amplio con vista al parque",
      precio_mensual: 1200.0,
      estado_id: estadoDisponible.id,
      creado_por: admin.id,
    },
  });

  // ---------- CONTRATOS ----------
  // Get estado_id for "activo"
  const estadoActivo = await prisma.estados_contrato.findFirst({
    where: { nombre: "activo" },
  });
  if (!estadoActivo) throw new Error("Estado 'activo' no encontrado");

  const contrato = await prisma.contratos.create({
    data: {
      departamento_id: departamento.id,
      inquilino_id: inquilino.id,
      propietario_id: propietario.id,
      fecha_inicio: new Date("2025-01-01"),
      fecha_fin: new Date("2025-12-31"),
      monto_mensual: 1200.0,
      dia_vencimiento: 5,
      estado_id: estadoActivo.id,
      creado_por: admin.id,
    },
  });

  // ---------- PAGOS ----------
  const estadoPendiente = await prisma.estados_pago.findUnique({
    where: { nombre: "pendiente" },
  });

  if (estadoPendiente) {
    await prisma.pagos.create({
      data: {
        contrato_id: contrato.id,
        periodo: new Date("2025-09-01"),
        monto_esperado: 1200.0,
        monto_pagado: 0,
        metodo: null,
        estado_id: estadoPendiente.id,
        notas: "Primer mes de alquiler",
      },
    });
  }

  console.log("✅ Seed completado con usuario, inquilino, departamento, contrato y pago");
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
