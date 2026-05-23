import { Router } from "express";
import {
  createDepartamento,
  getDepartamentos,
  getDepartamentoById,
  getMiDepartamentoActual,
  updateDepartamento,
  deleteDepartamento,
} from "../controllers/departamentos.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();

router.use(authMiddleware);

// Inquilino: acceso solo a su departamento actual
router.get("/mi/actual", requireRoles("inquilino"), getMiDepartamentoActual);

// Inquilino: sin acceso al listado ni por id arbitrario
router.get("/", requireRoles("admin", "propietario"), getDepartamentos);
router.get("/:id", requireRoles("admin", "propietario"), getDepartamentoById);

router.post("/", requireRoles("admin", "propietario"), createDepartamento);
router.put("/:id", requireRoles("admin", "propietario"), updateDepartamento);
router.delete("/:id", requireRoles("admin", "propietario"), deleteDepartamento);

export default router;
