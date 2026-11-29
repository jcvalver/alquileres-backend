/**
 * DB helper — provides a dedicated PrismaClient for test fixtures and assertions.
 *
 * Uses a separate PrismaClient instance with no query logging to keep test
 * output clean.  The application's src/prisma.ts singleton is unaffected.
 *
 * cleanupTestData() deletes records in FK-safe order so tests leave the
 * database in a clean state after each suite.
 */
import { PrismaClient } from "@prisma/client";

let _prisma: PrismaClient | null = null;

export function getTestPrisma(): PrismaClient {
  if (!_prisma) {
    _prisma = new PrismaClient({ log: [] });
  }
  return _prisma;
}

export async function disconnectTestPrisma(): Promise<void> {
  if (_prisma) {
    await _prisma.$disconnect();
    _prisma = null;
  }
}

export interface CleanupOpts {
  pagosIds?: bigint[];
  contratosIds?: bigint[];
  departamentosIds?: bigint[];
  inquilinosIds?: bigint[];
  propietariosIds?: bigint[];
  usuariosIds?: bigint[];
}

/**
 * Delete test records in FK-safe order.
 *
 * Order: pagos → contratos → departamentos → inquilinos → propietarios → usuarios
 *
 * This order ensures no FK constraint violation:
 *  - pagos reference contratos (deleted first)
 *  - contratos reference departamentos, inquilinos (deleted after contratos)
 *  - inquilinos/propietarios reference usuarios (deleted after both)
 */
export async function cleanupTestData(opts: CleanupOpts): Promise<void> {
  const db = getTestPrisma();

  if (opts.pagosIds?.length) {
    await db.pagos.deleteMany({ where: { id: { in: opts.pagosIds } } });
  }
  if (opts.contratosIds?.length) {
    await db.contratos.deleteMany({ where: { id: { in: opts.contratosIds } } });
  }
  if (opts.departamentosIds?.length) {
    // Prisma cascades pagos but NOT contratos from departamentos.
    // Any related contratos should already be in contratosIds above.
    await db.departamentos.deleteMany({ where: { id: { in: opts.departamentosIds } } });
  }
  if (opts.inquilinosIds?.length) {
    await db.inquilinos.deleteMany({ where: { id: { in: opts.inquilinosIds } } });
  }
  if (opts.propietariosIds?.length) {
    await db.propietarios.deleteMany({ where: { id: { in: opts.propietariosIds } } });
  }
  if (opts.usuariosIds?.length) {
    await db.usuarios.deleteMany({ where: { id: { in: opts.usuariosIds } } });
  }
}
