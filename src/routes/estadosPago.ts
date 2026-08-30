import { Router } from "express";
import {
  getEstadosPago,
  getEstadoPagoById,
  createEstadoPago,
  updateEstadoPago,
  deleteEstadoPago,
} from "../controllers/estadosPago.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();

router.use(authMiddleware);

router.get("/", getEstadosPago);
router.get("/:id", getEstadoPagoById);
router.post("/", requireRoles("admin"), createEstadoPago);
router.put("/:id", requireRoles("admin"), updateEstadoPago);
router.delete("/:id", requireRoles("admin"), deleteEstadoPago);

export default router;
