import { z } from "zod";
import { BR } from "../config/business-rules";

const escapeForCharClass = (s: string) => s.replace(/[-\\\]{}()*+?.,\\^$|#\s]/g, (c) => `\\${c}`);

export const UsuarioSchema = z
	.object({
		nombre: z.string().min(BR.usuario.nombre.min).max(BR.usuario.nombre.max).transform((v) => (BR.usuario.nombre.trim ? v.trim() : v)),
		email: z.string().email().max(BR.usuario.email.max).transform((v) => (BR.usuario.email.lowercase ? v.toLowerCase() : v)),
		password: z
			.string()
			.min(BR.usuario.password.min)
			.max(BR.usuario.password.max)
			.refine((p) => !BR.usuario.password.requireUppercase || /[A-Z]/.test(p), { message: "Debe contener mayúscula" })
			.refine((p) => !BR.usuario.password.requireLowercase || /[a-z]/.test(p), { message: "Debe contener minúscula" })
			.refine((p) => !BR.usuario.password.requireDigit || /\d/.test(p), { message: "Debe contener número" })
			.refine(
				(p) => {
					if (!BR.usuario.password.requireSpecial) return true;
					const esc = escapeForCharClass(BR.usuario.password.specialChars || "");
					return new RegExp(`[${esc}]`).test(p);
				},
				{ message: "Debe contener carácter especial" }
			),
		rol: z.enum(["admin", "propietario", "inquilino"]).optional(),
		activo: z.boolean().optional(),
		inquilino_id: z.union([z.string(), z.number()]).optional().nullable(),
		propietario_id: z.union([z.string(), z.number()]).optional().nullable(),
	})
	.strict();

export const UsuarioCreateSchema = UsuarioSchema.extend({ confirm_password: z.string() }).refine((d) => d.password === d.confirm_password, { message: "Passwords must match", path: ["confirm_password"] });
export const UsuarioUpdateSchema = UsuarioSchema.partial();

export const DepartamentoSchema = z
	.object({
		nombre: z.string().min(BR.departamento.nombre.min).max(BR.departamento.nombre.max).transform((v) => (BR.departamento.nombre.trim ? v.trim() : v)),
		direccion: z.string().min(BR.departamento.direccion.min).max(BR.departamento.direccion.max).transform((v) => (BR.departamento.direccion.trim ? v.trim() : v)),
		descripcion: z.string().max(BR.departamento.descripcion.max).optional().transform((v) => (v ? v.trim() : v)),
		precio_mensual: z.number().min(BR.departamento.precio_mensual.min).max(BR.departamento.precio_mensual.max),
		propietario_id: z.union([z.string(), z.number()]).optional(),
		estado: z.string().optional(),
	})
	.strict();

export const DepartamentoCreateSchema = DepartamentoSchema;
export const DepartamentoUpdateSchema = DepartamentoSchema.partial();

export const PagoSchema = z
	.object({
		periodo: z.string().min(1),
		fecha_pago: z.string().optional().nullable(),
		monto_pagado: z.number().min(0),
		monto_esperado: z.number().min(0),
		metodo: z.string().optional(),
		estado_id: z.number().optional(),
		tipo_pago_id: z.number().optional().nullable(),
		notas: z.string().max(BR.pago.notas.max).optional(),
		contrato_id: z.number().optional(),
	})
	.strict();

// Backend file validation helper (expects object with mimetype, size, originalname)
export function validateFileUploadBackend(file: { mimetype?: string; size?: number; originalname?: string } | undefined | null, allowedMimes: string[], maxSize: number) {
	if (!file) return { valid: true };
	const mimetype = file.mimetype || "";
	const size = file.size || 0;
	if (!allowedMimes.includes(mimetype)) return { valid: false, error: `Tipo no permitido: ${mimetype}` };
	if (size > maxSize) return { valid: false, error: `Archivo demasiado grande. Máximo: ${maxSize} bytes` };
	return { valid: true };
}

export default {
	UsuarioSchema,
	UsuarioCreateSchema,
	UsuarioUpdateSchema,
	DepartamentoSchema,
	DepartamentoCreateSchema,
	DepartamentoUpdateSchema,
	PagoSchema,
	validateFileUploadBackend,
};
