import { Router } from "express";
import {
  getInquilinos,
  getInquilinoById,
  createInquilino,
  updateInquilino,
  deleteInquilino,
} from "../controllers/inquilinos.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();

router.use(authMiddleware);

// Admin full. Propietario: read-only. Inquilino: sin acceso.
router.get("/", requireRoles("admin", "propietario"), getInquilinos);
router.get("/:id", requireRoles("admin", "propietario"), getInquilinoById);
router.post("/", requireRoles("admin", "propietario"), createInquilino);
router.put("/:id", requireRoles("admin", "propietario"), updateInquilino);
router.delete("/:id", requireRoles("admin", "propietario"), deleteInquilino);

export default router;
