import { Router } from "express";
import { getContratos, getContratoById, createContrato, updateContrato, deleteContrato, getContratosVigentes,
    getContratosVencidos,
    getContratosPorVencer,
    getResumenContratos } from "../controllers/contratos.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();

// Rutas CRUD
router.use(authMiddleware);

// Listas/resúmenes (van antes que /:id)
router.get("/vigentes", getContratosVigentes);
router.get("/vencidos", getContratosVencidos);
router.get("/por-vencer", getContratosPorVencer);
router.get("/resumen", getResumenContratos);

router.get("/", getContratos);
router.get("/:id", getContratoById);

// Escritura: solo admin/propietario
router.post("/", requireRoles("admin", "propietario"), createContrato);
router.put("/:id", requireRoles("admin", "propietario"), updateContrato);
router.delete("/:id", requireRoles("admin", "propietario"), deleteContrato);

export default router;
