import { Router } from "express";
import { register, registerByAdmin, login } from "../controllers/auth.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";
import { validateRequest } from "../middlewares/validate-request";
import { UsuarioCreateSchema } from "../lib/validation-schemas";

const router = Router();
// Validate incoming registration payload with Zod (blocking enabled)
router.post("/register", validateRequest(UsuarioCreateSchema, { blocking: true }), register);
router.post("/admin/register", authMiddleware, requireRoles("admin"), validateRequest(UsuarioCreateSchema, { blocking: true }), registerByAdmin);
router.post("/login", login);

export default router;
