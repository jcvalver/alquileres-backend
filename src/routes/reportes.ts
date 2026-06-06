import { Router } from "express";
import { getResumenGeneral, getPagosPorPeriodo, getPagosAtrasados, getDashboard, getContratosActivos, getEvolucion } from "../controllers/reportes.controller";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.use(authMiddleware);

router.get("/resumen", getResumenGeneral);
router.get("/pagos", getPagosPorPeriodo); // /api/reportes/pagos?year=2025&month=09
router.get("/atrasados", getPagosAtrasados);
router.get("/dashboard", getDashboard);
router.get("/evolucion", getEvolucion); // /api/reportes/evolucion?meses=6
router.get("/pagos-atrasados", getPagosAtrasados);
router.get("/contratos-activos", getContratosActivos);
export default router;
