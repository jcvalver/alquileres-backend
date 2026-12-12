import { Router } from "express";
import { register, registerByAdmin, login } from "../controllers/auth.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";
import { validateRequest } from "../middlewares/validate-request";
import { loginLimiter } from "../middlewares/rate-limit";
import { UsuarioCreateSchema } from "../lib/validation-schemas";

const router = Router();

// Validate incoming registration payload with Zod (blocking enabled)
router.post("/register", validateRequest(UsuarioCreateSchema, { blocking: true }), register);

// Admin registration - requiere autenticación y rol admin
router.post(
  "/admin/register",
  authMiddleware,
  requireRoles("admin"),
  validateRequest(UsuarioCreateSchema, { blocking: true }),
  registerByAdmin
);

// Login - con rate limiting para proteger contra fuerza bruta
router.post("/login", loginLimiter, login);

export default router;
