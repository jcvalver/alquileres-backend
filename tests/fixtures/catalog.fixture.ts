/**
 * Catalog fixture — ensures catalog/lookup tables are populated in the test database.
 *
 * Catalog data (roles, estados_*) is shared across all tests in a suite.
 * Uses upsert so it is safe to call multiple times.
 *
 * Returns typed IDs so test code never hard-codes catalog IDs.
 */
import { getTestPrisma } from "../helpers/db.helper";

export interface CatalogIds {
  estadoDepDisponible: number;
  estadoDepOcupado: number;
  estadoDepMantenimiento: number;
  estadoContratoActivo: number;
  estadoContratoVencido: number;
  estadoContratoTerminado: number;
  estadoPagoPendiente: number;
  estadoPagoPagado: number;
  estadoPagoAtrasado: number;
  rolAdmin: bigint;
  rolPropietario: bigint;
  rolInquilino: bigint;
}

let _catalog: CatalogIds | null = null;

export async function getCatalogIds(): Promise<CatalogIds> {
  if (_catalog) return _catalog;

  const db = getTestPrisma();

  // ── Roles ──────────────────────────────────────────────────────────────────
  await db.roles.upsert({
    where: { nombre: "admin" },
    update: {},
    create: { nombre: "admin", descripcion: "Administrador" },
  });
  await db.roles.upsert({
    where: { nombre: "propietario" },
    update: {},
    create: { nombre: "propietario", descripcion: "Propietario" },
  });
  await db.roles.upsert({
    where: { nombre: "inquilino" },
    update: {},
    create: { nombre: "inquilino", descripcion: "Inquilino" },
  });

  // ── Estados departamento ───────────────────────────────────────────────────
  await db.estados_departamento.upsert({
    where: { nombre: "disponible" },
    update: {},
    create: { nombre: "disponible", color_hex: "#28A745", orden: 1 },
  });
  await db.estados_departamento.upsert({
    where: { nombre: "ocupado" },
    update: {},
    create: { nombre: "ocupado", color_hex: "#DC3545", orden: 2 },
  });
  await db.estados_departamento.upsert({
    where: { nombre: "mantenimiento" },
    update: {},
    create: { nombre: "mantenimiento", color_hex: "#FFA500", orden: 3 },
  });

  // ── Estados contrato ───────────────────────────────────────────────────────
  await db.estados_contrato.upsert({
    where: { nombre: "activo" },
    update: {},
    create: { nombre: "activo", color_hex: "#28A745", orden: 1 },
  });
  await db.estados_contrato.upsert({
    where: { nombre: "vencido" },
    update: {},
    create: { nombre: "vencido", color_hex: "#DC3545", orden: 2 },
  });
  await db.estados_contrato.upsert({
    where: { nombre: "terminado" },
    update: {},
    create: { nombre: "terminado", color_hex: "#6C757D", orden: 3 },
  });

  // ── Estados pago ───────────────────────────────────────────────────────────
  await db.estados_pago.upsert({
    where: { nombre: "pendiente" },
    update: {},
    create: { nombre: "pendiente", color_hex: "#FFA500", orden: 1 },
  });
  await db.estados_pago.upsert({
    where: { nombre: "pagado" },
    update: {},
    create: { nombre: "pagado", color_hex: "#28A745", orden: 2 },
  });
  await db.estados_pago.upsert({
    where: { nombre: "atrasado" },
    update: {},
    create: { nombre: "atrasado", color_hex: "#DC3545", orden: 3 },
  });

  // ── Read back IDs ──────────────────────────────────────────────────────────
  const [rolAdmin, rolProp, rolInq] = await Promise.all([
    db.roles.findFirstOrThrow({ where: { nombre: "admin" }, select: { id: true } }),
    db.roles.findFirstOrThrow({ where: { nombre: "propietario" }, select: { id: true } }),
    db.roles.findFirstOrThrow({ where: { nombre: "inquilino" }, select: { id: true } }),
  ]);

  const [edDisp, edOcup, edMant, ecActivo, ecVencido, ecTerminado, epPend, epPag, epAtras] =
    await Promise.all([
      db.estados_departamento.findFirstOrThrow({ where: { nombre: "disponible" }, select: { id: true } }),
      db.estados_departamento.findFirstOrThrow({ where: { nombre: "ocupado" }, select: { id: true } }),
      db.estados_departamento.findFirstOrThrow({ where: { nombre: "mantenimiento" }, select: { id: true } }),
      db.estados_contrato.findFirstOrThrow({ where: { nombre: "activo" }, select: { id: true } }),
      db.estados_contrato.findFirstOrThrow({ where: { nombre: "vencido" }, select: { id: true } }),
      db.estados_contrato.findFirstOrThrow({ where: { nombre: "terminado" }, select: { id: true } }),
      db.estados_pago.findFirstOrThrow({ where: { nombre: "pendiente" }, select: { id: true } }),
      db.estados_pago.findFirstOrThrow({ where: { nombre: "pagado" }, select: { id: true } }),
      db.estados_pago.findFirstOrThrow({ where: { nombre: "atrasado" }, select: { id: true } }),
    ]);

  _catalog = {
    estadoDepDisponible: edDisp.id,
    estadoDepOcupado: edOcup.id,
    estadoDepMantenimiento: edMant.id,
    estadoContratoActivo: ecActivo.id,
    estadoContratoVencido: ecVencido.id,
    estadoContratoTerminado: ecTerminado.id,
    estadoPagoPendiente: epPend.id,
    estadoPagoPagado: epPag.id,
    estadoPagoAtrasado: epAtras.id,
    rolAdmin: rolAdmin.id,
    rolPropietario: rolProp.id,
    rolInquilino: rolInq.id,
  };

  return _catalog;
}

/** Reset the in-memory cache (call between test suites if needed). */
export function resetCatalogCache(): void {
  _catalog = null;
}
