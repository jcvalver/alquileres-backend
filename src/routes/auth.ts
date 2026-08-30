import { Router } from "express";
import { register, registerByAdmin, login } from "../controllers/auth.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";

const router = Router();
router.post("/register", register);
router.post("/admin/register", authMiddleware, requireRoles("admin"), registerByAdmin);
router.post("/login", login);

export default router;
