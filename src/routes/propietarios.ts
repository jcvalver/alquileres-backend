import { Router } from "express";
import {
  getPropietarios,
  getPropietarioById,
  createPropietario,
  updatePropietario,
  deletePropietario,
} from "../controllers/propietarios.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();

router.use(authMiddleware);

// Solo ADMIN puede gestionar propietarios
router.get("/", requireRoles("admin"), getPropietarios);
router.get("/:id", requireRoles("admin"), getPropietarioById);
router.post("/", requireRoles("admin"), createPropietario);
router.put("/:id", requireRoles("admin"), updatePropietario);
router.delete("/:id", requireRoles("admin"), deletePropietario);

export default router;
