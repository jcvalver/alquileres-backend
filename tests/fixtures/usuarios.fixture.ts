/**
 * Usuarios fixture — creates test users, propietarios, and inquilinos.
 *
 * Uses unique emails (timestamp + random suffix) to prevent conflicts
 * between parallel or repeated test runs.
 *
 * bcrypt rounds are set to 1 (minimum) to keep fixture creation fast.
 * This is acceptable because tests do NOT use real passwords for most
 * operations — JWT tokens are generated directly by auth.helper.ts.
 */
import bcrypt from "bcrypt";
import { getTestPrisma } from "../helpers/db.helper";
import { getCatalogIds } from "./catalog.fixture";

/** Password that satisfies all business rules (uppercase, lowercase, digit, special). */
export const TEST_PASSWORD = "Test1234!";

/** Minimum bcrypt rounds for test speed (never use in production). */
const BCRYPT_ROUNDS = 1;

function uniqueEmail(prefix: string): string {
  const ts = Date.now();
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${ts}-${rand}@test.qp`;
}

function uniqueDni(): string {
  // 8-digit DNI (matches BR regex)
  return String(10_000_000 + Math.floor(Math.random() * 89_999_999));
}

// ─── Result types ─────────────────────────────────────────────────────────────

export interface TestUser {
  id: bigint;
  email: string;
  nombre: string;
  passwordHash: string;
}

export interface TestPropietario {
  id: bigint;
  userId: bigint;
}

export interface TestInquilino {
  id: bigint;
  userId: bigint;
}

// ─── Factories ────────────────────────────────────────────────────────────────

export async function createTestAdmin(): Promise<TestUser> {
  const catalog = await getCatalogIds();
  const db = getTestPrisma();
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_ROUNDS);
  const ts = Date.now();

  const user = await db.usuarios.create({
    data: {
      nombre: `Admin Test ${ts}`,
      email: uniqueEmail("admin"),
      password_hash: passwordHash,
      activo: true,
      rol_id: catalog.rolAdmin,
    },
  });

  return { id: user.id, email: user.email, nombre: user.nombre, passwordHash };
}

export async function createTestPropietario(): Promise<{
  user: TestUser;
  propietario: TestPropietario;
}> {
  const catalog = await getCatalogIds();
  const db = getTestPrisma();
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_ROUNDS);
  const ts = Date.now();

  const user = await db.usuarios.create({
    data: {
      nombre: `Propietario Test ${ts}`,
      email: uniqueEmail("prop"),
      password_hash: passwordHash,
      activo: true,
      rol_id: catalog.rolPropietario,
    },
  });

  const propietario = await db.propietarios.create({
    data: {
      nombre: user.nombre,
      usuario_id: user.id,
      creado_por: user.id,
      activo: true,
    },
  });

  return {
    user: { id: user.id, email: user.email, nombre: user.nombre, passwordHash },
    propietario: { id: propietario.id, userId: user.id },
  };
}

export async function createTestInquilino(): Promise<{
  user: TestUser;
  inquilino: TestInquilino;
}> {
  const catalog = await getCatalogIds();
  const db = getTestPrisma();
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_ROUNDS);
  const ts = Date.now();

  const user = await db.usuarios.create({
    data: {
      nombre: `Inquilino Test ${ts}`,
      email: uniqueEmail("inq"),
      password_hash: passwordHash,
      activo: true,
      rol_id: catalog.rolInquilino,
    },
  });

  const inquilino = await db.inquilinos.create({
    data: {
      nombre: user.nombre,
      apellido: "Test",
      dni: uniqueDni(),
      usuario_id: user.id,
      activo: true,
    },
  });

  return {
    user: { id: user.id, email: user.email, nombre: user.nombre, passwordHash },
    inquilino: { id: inquilino.id, userId: user.id },
  };
}
