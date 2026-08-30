import { Router } from "express";
import {
  getTiposPago,
  getTipoPagoById,
  createTipoPago,
  updateTipoPago,
  deleteTipoPago,
} from "../controllers/tiposPago.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();

router.use(authMiddleware);

router.get("/", getTiposPago);
router.get("/:id", getTipoPagoById);
router.post("/", requireRoles("admin"), createTipoPago);
router.put("/:id", requireRoles("admin"), updateTipoPago);
router.delete("/:id", requireRoles("admin"), deleteTipoPago);

export default router;
