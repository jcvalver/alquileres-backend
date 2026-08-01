import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Iniciando seeding de catálogos...");

  // ---------- ESTADOS DE PAGO ----------
  const estadosPago = [
    { nombre: "pendiente", descripcion: "Pago aún no realizado", color_hex: "#FFA500", orden: 1 },
    { nombre: "pagado",    descripcion: "Pago realizado con éxito", color_hex: "#28A745", orden: 2 },
    { nombre: "atrasado",  descripcion: "Pago vencido sin realizar", color_hex: "#DC3545", orden: 3 },
  ];

  for (const estado of estadosPago) {
    await prisma.estados_pago.upsert({
      where: { nombre: estado.nombre },
      update: { descripcion: estado.descripcion, color_hex: estado.color_hex, orden: estado.orden },
      create: estado,
    });
  }
  console.log("  ✅ estados_pago");

  // ---------- ESTADOS DE DEPARTAMENTO ----------
  const estadosDepartamento = [
    { nombre: "disponible",    descripcion: "Departamento disponible para arrendar", color_hex: "#28A745", orden: 1 },
    { nombre: "ocupado",       descripcion: "Departamento con contrato activo",       color_hex: "#007BFF", orden: 2 },
    { nombre: "mantenimiento", descripcion: "Departamento en mantenimiento",           color_hex: "#FFC107", orden: 3 },
    { nombre: "inactivo",      descripcion: "Departamento dado de baja del sistema",  color_hex: "#DC3545", orden: 4 },
  ];

  for (const estado of estadosDepartamento) {
    await prisma.estados_departamento.upsert({
      where: { nombre: estado.nombre },
      update: { descripcion: estado.descripcion, color_hex: estado.color_hex, orden: estado.orden },
      create: estado,
    });
  }
  console.log("  ✅ estados_departamento");

  // ---------- ESTADOS DE CONTRATO ----------
  const estadosContrato = [
    { nombre: "activo",     descripcion: "Contrato vigente",            color_hex: "#28A745", orden: 1 },
    { nombre: "vencido",    descripcion: "Contrato con fecha expirada", color_hex: "#FFA500", orden: 2 },
    { nombre: "finalizado", descripcion: "Contrato terminado",          color_hex: "#6C757D", orden: 3 },
  ];

  for (const estado of estadosContrato) {
    await prisma.estados_contrato.upsert({
      where: { nombre: estado.nombre },
      update: { descripcion: estado.descripcion, color_hex: estado.color_hex, orden: estado.orden },
      create: estado,
    });
  }
  console.log("  ✅ estados_contrato");

  // ---------- TIPOS DE PAGO ----------
  const tiposPago = [
    { nombre: "Alquiler",      descripcion: "Pago mensual de renta" },
    { nombre: "Mantenimiento", descripcion: "Cuota de mantenimiento del inmueble" },
    { nombre: "Servicios",     descripcion: "Servicios básicos incluidos" },
    { nombre: "Multa",         descripcion: "Penalidad por incumplimiento" },
    { nombre: "Garantía",      descripcion: "Depósito en garantía" },
  ];

  for (const tipo of tiposPago) {
    await prisma.tipos_pago.upsert({
      where: { nombre: tipo.nombre },
      update: { descripcion: tipo.descripcion },
      create: tipo,
    });
  }
  console.log("  ✅ tipos_pago");

  console.log("✅ Seeding de catálogos completado.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
