/**
 * FASE 1 — QualityPilot: Test suite for /api/departamentos
 *
 * Module:    Departamentos
 * Coverage:  CREATE · LIST · GET-BY-ID · GET-MI-ACTUAL · UPDATE · DELETE
 * Total:     25 test cases
 *
 * Legend:
 *  ✅ PASS expected   — tests current, correct application behavior
 *  ⚠️  FAIL expected  — tests DESIRED behavior; reveals a known validation gap
 *                       in the backend (no validateRequest middleware on this route).
 *                       Failing tests are intentional QA feedback, not broken tests.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import supertest from "supertest";
import app from "../../src/app";
import { cleanupTestData, getTestPrisma } from "../helpers/db.helper";
import {
  generateAdminToken,
  generatePropietarioToken,
  generateInquilinoToken,
} from "../helpers/auth.helper";
import {
  createTestAdmin,
  createTestPropietario,
  createTestInquilino,
} from "../fixtures/usuarios.fixture";
import { getCatalogIds } from "../fixtures/catalog.fixture";

const api = supertest(app);
const db = getTestPrisma();

// ─── Shared state ─────────────────────────────────────────────────────────────

type Cleanup = {
  pagosIds: bigint[];
  contratosIds: bigint[];
  departamentosIds: bigint[];
  inquilinosIds: bigint[];
  propietariosIds: bigint[];
  usuariosIds: bigint[];
};

const gc: Cleanup = {
  pagosIds: [],
  contratosIds: [],
  departamentosIds: [],
  inquilinosIds: [],
  propietariosIds: [],
  usuariosIds: [],
};

let adminToken: string;
let propietarioToken: string;
let propietarioId: bigint;
let propietarioUserId: bigint;
let otherPropietarioToken: string;
let otherPropietarioId: bigint;
let inquilinoToken: string;
let inquilinoId: bigint;
let catalog: Awaited<ReturnType<typeof getCatalogIds>>;

beforeAll(async () => {
  catalog = await getCatalogIds();

  // Admin
  const adminUser = await createTestAdmin();
  gc.usuariosIds.push(adminUser.id);
  adminToken = generateAdminToken(adminUser.id.toString());

  // Propietario A
  const { user: propAUser, propietario: propA } = await createTestPropietario();
  propietarioId = propA.id;
  propietarioUserId = propA.userId;
  gc.usuariosIds.push(propAUser.id);
  gc.propietariosIds.push(propA.id);
  propietarioToken = generatePropietarioToken(propA.userId.toString(), propA.id.toString());

  // Propietario B — used to test scoping (should not see A's data)
  const { user: propBUser, propietario: propB } = await createTestPropietario();
  otherPropietarioId = propB.id;
  gc.usuariosIds.push(propBUser.id);
  gc.propietariosIds.push(propB.id);
  otherPropietarioToken = generatePropietarioToken(propB.userId.toString(), propB.id.toString());

  // Inquilino
  const { user: inqUser, inquilino: inq } = await createTestInquilino();
  inquilinoId = inq.id;
  gc.usuariosIds.push(inqUser.id);
  gc.inquilinosIds.push(inq.id);
  inquilinoToken = generateInquilinoToken(inq.userId.toString(), inq.id.toString());
});

afterAll(async () => {
  await cleanupTestData(gc);
});

// =============================================================================
// POST /api/departamentos — Crear departamento
// =============================================================================

describe("POST /api/departamentos", () => {
  it("TC-DEP-01 ✅ admin crea un departamento válido → 200 con id y datos", async () => {
    const payload = {
      nombre: "Dpto QP Admin Test",
      direccion: "Av. QualityPilot 1001",
      descripcion: "Creado por suite automatizada",
      precio_mensual: 1500,
      propietario_id: propietarioId.toString(),
      estado: "disponible",
    };

    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.nombre).toBe("Dpto QP Admin Test");
    expect(res.body.direccion).toBe("Av. QualityPilot 1001");

    gc.departamentosIds.push(BigInt(res.body.id));

    // DB persistence assertion
    const inDB = await db.departamentos.findFirst({
      where: { nombre: "Dpto QP Admin Test" },
    });
    expect(inDB).not.toBeNull();
    expect(inDB!.direccion).toBe("Av. QualityPilot 1001");
  });

  it("TC-DEP-02 ✅ propietario crea su propio departamento → 200", async () => {
    const payload = {
      nombre: "Dpto QP Propietario Test",
      direccion: "Jr. Propietario Test 456",
      precio_mensual: 800,
      estado: "disponible",
    };

    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${propietarioToken}`)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    gc.departamentosIds.push(BigInt(res.body.id));
  });

  it("TC-DEP-03 ✅ sin token de autenticación → 401 AUTH_NO_TOKEN", async () => {
    const res = await api
      .post("/api/departamentos")
      .send({ nombre: "Sin token", direccion: "Alguna dirección válida", precio_mensual: 100 });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("AUTH_NO_TOKEN");
  });

  it("TC-DEP-04 ✅ rol inquilino no puede crear → 403 AUTH_FORBIDDEN", async () => {
    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${inquilinoToken}`)
      .send({
        nombre: "Dpto Prohibido",
        direccion: "Calle Prohibida 789",
        precio_mensual: 500,
      });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("AUTH_FORBIDDEN");
  });

  it("TC-DEP-05 ⚠️ nombre vacío → 400 [GAP: falta validateRequest en esta ruta]", async () => {
    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        nombre: "",
        direccion: "Calle Válida 100",
        precio_mensual: 500,
        propietario_id: propietarioId.toString(),
      });

    // Desired: 400. Current: 200 (no server-side validation on this route).
    // This test intentionally reveals a missing validation gap.
    expect(res.status).toBe(400);
  });

  it("TC-DEP-06 ⚠️ nombre > 100 chars → 400 [GAP: falta validateRequest en esta ruta]", async () => {
    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        nombre: "A".repeat(101),
        direccion: "Calle Válida 100",
        precio_mensual: 500,
        propietario_id: propietarioId.toString(),
      });

    // Desired: 400. Current: 200 (business rule max=100 not enforced by middleware).
    expect(res.status).toBe(400);
  });

  it("TC-DEP-07 ⚠️ dirección < 5 chars → 400 [GAP: falta validateRequest en esta ruta]", async () => {
    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        nombre: "Departamento Válido",
        direccion: "Ab3",   // 3 chars — business rule min is 5
        precio_mensual: 500,
        propietario_id: propietarioId.toString(),
      });

    // Desired: 400. Current: 200 (no validation).
    expect(res.status).toBe(400);
  });

  it("TC-DEP-08 ⚠️ precio_mensual negativo → 400 [GAP: falta validateRequest en esta ruta]", async () => {
    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        nombre: "Departamento Válido",
        direccion: "Calle Válida 100",
        precio_mensual: -500,
        propietario_id: propietarioId.toString(),
      });

    // Desired: 400. Current: 200 (no validation).
    expect(res.status).toBe(400);
  });

  it("TC-DEP-09 ✅ estado inválido → 400 VALIDATION_FAILED", async () => {
    const res = await api
      .post("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        nombre: "Departamento Válido",
        direccion: "Calle Válida 100",
        precio_mensual: 500,
        propietario_id: propietarioId.toString(),
        estado: "estado_inexistente",
      });

    // The controller explicitly checks this — returns 400.
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_FAILED");
  });
});

// =============================================================================
// GET /api/departamentos — Listar departamentos
// =============================================================================

describe("GET /api/departamentos", () => {
  let depPropAId: bigint;
  let depPropBId: bigint;

  beforeAll(async () => {
    // Create a known departamento for propietario A
    const depA = await db.departamentos.create({
      data: {
        nombre: "Dpto Listar PropA",
        direccion: "Av. Listar PropA 100",
        precio_mensual: 1000,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepDisponible,
      },
    });
    depPropAId = depA.id;
    gc.departamentosIds.push(depA.id);

    // Create a departamento for propietario B
    const depB = await db.departamentos.create({
      data: {
        nombre: "Dpto Listar PropB",
        direccion: "Av. Listar PropB 200",
        precio_mensual: 1200,
        propietario_id: otherPropietarioId,
        creado_por: otherPropietarioId,
        estado_id: catalog.estadoDepDisponible,
      },
    });
    depPropBId = depB.id;
    gc.departamentosIds.push(depB.id);
  });

  it("TC-DEP-10 ✅ admin obtiene lista completa → 200 array que incluye ambos propietarios", async () => {
    const res = await api
      .get("/api/departamentos")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);

    const ids = res.body.map((d: { id: string }) => d.id);
    expect(ids).toContain(depPropAId.toString());
    expect(ids).toContain(depPropBId.toString());
  });

  it("TC-DEP-11 ✅ propietario A solo ve SUS departamentos, no los de B → scoping correcto", async () => {
    const res = await api
      .get("/api/departamentos")
      .set("Authorization", `Bearer ${propietarioToken}`);

    expect(res.status).toBe(200);
    const ids = res.body.map((d: { id: string }) => d.id);

    expect(ids).toContain(depPropAId.toString());
    expect(ids).not.toContain(depPropBId.toString());
  });

  it("TC-DEP-12 ✅ sin token → 401", async () => {
    const res = await api.get("/api/departamentos");
    expect(res.status).toBe(401);
  });

  it("TC-DEP-13 ✅ rol inquilino → 403 (no puede listar departamentos)", async () => {
    const res = await api
      .get("/api/departamentos")
      .set("Authorization", `Bearer ${inquilinoToken}`);

    expect(res.status).toBe(403);
  });
});

// =============================================================================
// GET /api/departamentos/:id — Obtener por ID
// =============================================================================

describe("GET /api/departamentos/:id", () => {
  let depPropAId: bigint;
  let depPropBId: bigint;

  beforeAll(async () => {
    const depA = await db.departamentos.create({
      data: {
        nombre: "Dpto GetById PropA",
        direccion: "Calle GetById 101",
        precio_mensual: 900,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepDisponible,
      },
    });
    depPropAId = depA.id;
    gc.departamentosIds.push(depA.id);

    const depB = await db.departamentos.create({
      data: {
        nombre: "Dpto GetById PropB (Ajeno)",
        direccion: "Calle Ajena 505",
        precio_mensual: 505,
        propietario_id: otherPropietarioId,
        creado_por: otherPropietarioId,
        estado_id: catalog.estadoDepDisponible,
      },
    });
    depPropBId = depB.id;
    gc.departamentosIds.push(depB.id);
  });

  it("TC-DEP-14 ✅ admin obtiene departamento existente → 200 con datos correctos", async () => {
    const res = await api
      .get(`/api/departamentos/${depPropAId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.nombre).toBe("Dpto GetById PropA");
    expect(res.body.id).toBe(depPropAId.toString());
  });

  it("TC-DEP-15 ✅ ID inexistente → 404 RESOURCE_NOT_FOUND", async () => {
    const res = await api
      .get("/api/departamentos/999999999999")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("RESOURCE_NOT_FOUND");
  });

  it("TC-DEP-16 ✅ propietario A no puede ver departamento de propietario B → 404 (scoped)", async () => {
    // The controller filters by propietario_id, so the foreign dep is not found.
    const res = await api
      .get(`/api/departamentos/${depPropBId}`)
      .set("Authorization", `Bearer ${propietarioToken}`);

    expect(res.status).toBe(404);
  });
});

// =============================================================================
// GET /api/departamentos/mi/actual — Departamento del inquilino
// =============================================================================

describe("GET /api/departamentos/mi/actual", () => {
  it("TC-DEP-17 ✅ rol admin intenta endpoint exclusivo de inquilino → 403", async () => {
    const res = await api
      .get("/api/departamentos/mi/actual")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(403);
  });

  it("TC-DEP-18 ✅ inquilino sin contrato activo → 404 RESOURCE_NOT_FOUND", async () => {
    const res = await api
      .get("/api/departamentos/mi/actual")
      .set("Authorization", `Bearer ${inquilinoToken}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("RESOURCE_NOT_FOUND");
  });

  it("TC-DEP-19 ✅ inquilino con contrato activo → 200 con departamento correcto", async () => {
    // Create departamento + active contract for the test inquilino
    const dep = await db.departamentos.create({
      data: {
        nombre: "Dpto MiActual Inquilino",
        direccion: "Av. MiActual 303",
        precio_mensual: 900,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepOcupado,
      },
    });
    gc.departamentosIds.push(dep.id);

    const contrato = await db.contratos.create({
      data: {
        departamento_id: dep.id,
        inquilino_id: inquilinoId,
        propietario_id: propietarioId,
        fecha_inicio: new Date("2026-01-01T00:00:00Z"),
        monto_mensual: 900,
        dia_vencimiento: 5,
        estado_id: catalog.estadoContratoActivo,
        creado_por: propietarioUserId,
      },
    });
    gc.contratosIds.push(contrato.id);

    const res = await api
      .get("/api/departamentos/mi/actual")
      .set("Authorization", `Bearer ${inquilinoToken}`);

    expect(res.status).toBe(200);
    expect(res.body.nombre).toBe("Dpto MiActual Inquilino");
  });
});

// =============================================================================
// PUT /api/departamentos/:id — Actualizar departamento
// =============================================================================

describe("PUT /api/departamentos/:id", () => {
  let depToUpdateId: bigint;

  beforeAll(async () => {
    const dep = await db.departamentos.create({
      data: {
        nombre: "Dpto Update Original",
        direccion: "Calle Update 200",
        precio_mensual: 600,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepDisponible,
      },
    });
    depToUpdateId = dep.id;
    gc.departamentosIds.push(dep.id);
  });

  it("TC-DEP-20 ✅ admin actualiza departamento → 200 con nuevos datos + DB persistida", async () => {
    const res = await api
      .put(`/api/departamentos/${depToUpdateId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        nombre: "Dpto Update Modificado",
        direccion: "Calle Update 200",
        precio_mensual: 750,
      });

    expect(res.status).toBe(200);
    expect(res.body.nombre).toBe("Dpto Update Modificado");

    // DB persistence
    const inDB = await db.departamentos.findFirst({ where: { id: depToUpdateId } });
    expect(Number(inDB!.precio_mensual)).toBe(750);
  });

  it("TC-DEP-21 ✅ inquilino intenta actualizar → 403 AUTH_FORBIDDEN", async () => {
    const res = await api
      .put(`/api/departamentos/${depToUpdateId}`)
      .set("Authorization", `Bearer ${inquilinoToken}`)
      .send({ nombre: "Intento Inquilino", direccion: "Calle Update 200", precio_mensual: 1 });

    expect(res.status).toBe(403);
  });

  it("TC-DEP-22 ⚠️ actualizar con nombre vacío → 400 [GAP: falta validateRequest en esta ruta]", async () => {
    const res = await api
      .put(`/api/departamentos/${depToUpdateId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ nombre: "", direccion: "Calle Update 200", precio_mensual: 500 });

    // Desired: 400. Current: 200 (no validation on PUT either).
    expect(res.status).toBe(400);
  });
});

// =============================================================================
// DELETE /api/departamentos/:id — Eliminar departamento
// =============================================================================

describe("DELETE /api/departamentos/:id", () => {
  it("TC-DEP-23 ✅ admin elimina departamento sin contratos → 200 + registro eliminado de DB", async () => {
    const dep = await db.departamentos.create({
      data: {
        nombre: "Dpto Para Eliminar",
        direccion: "Calle Eliminar 999",
        precio_mensual: 1,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepDisponible,
      },
    });

    const res = await api
      .delete(`/api/departamentos/${dep.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toContain("eliminado");

    // Verify removed from DB
    const inDB = await db.departamentos.findFirst({ where: { id: dep.id } });
    expect(inDB).toBeNull();
  });

  it("TC-DEP-24 ✅ inquilino intenta eliminar → 403 AUTH_FORBIDDEN", async () => {
    const dep = await db.departamentos.create({
      data: {
        nombre: "Dpto No Puede Eliminar",
        direccion: "Calle No Eliminar 888",
        precio_mensual: 1,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepDisponible,
      },
    });
    gc.departamentosIds.push(dep.id);

    const res = await api
      .delete(`/api/departamentos/${dep.id}`)
      .set("Authorization", `Bearer ${inquilinoToken}`);

    expect(res.status).toBe(403);
  });

  it("TC-DEP-25 ✅ eliminar departamento con contrato activo → 409 DEPENDENCY_CONFLICT", async () => {
    const dep = await db.departamentos.create({
      data: {
        nombre: "Dpto Con Contrato Activo",
        direccion: "Calle Contrato Activo 777",
        precio_mensual: 1,
        propietario_id: propietarioId,
        creado_por: propietarioUserId,
        estado_id: catalog.estadoDepOcupado,
      },
    });
    gc.departamentosIds.push(dep.id);

    const contrato = await db.contratos.create({
      data: {
        departamento_id: dep.id,
        inquilino_id: inquilinoId,
        propietario_id: propietarioId,
        fecha_inicio: new Date("2026-06-01T00:00:00Z"),
        monto_mensual: 1,
        dia_vencimiento: 5,
        estado_id: catalog.estadoContratoActivo,
        creado_por: propietarioUserId,
      },
    });
    gc.contratosIds.push(contrato.id);

    const res = await api
      .delete(`/api/departamentos/${dep.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    // Controller handles P2003 (FK constraint) and returns 409 DEPENDENCY_CONFLICT
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("DEPENDENCY_CONFLICT");
  });
});
