import { Router } from "express";
import { getUsers, getUserById, updateUser, deleteUser } from "../controllers/user.controller";
import { authMiddleware, requireRoles } from "../middlewares/auth";
import { validateRequest } from "../middlewares/validate-request";
import { UsuarioUpdateSchema } from "../lib/validation-schemas";

const router = Router();

router.use(authMiddleware);
router.use(requireRoles("admin"));

router.get("/", getUsers);
router.get("/:id", getUserById);
router.put("/:id", validateRequest(UsuarioUpdateSchema, { blocking: true }), updateUser);
router.delete("/:id", deleteUser);

export default router;
