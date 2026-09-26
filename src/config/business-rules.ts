// Centralized business rules for backend
// Mirrors frontend rules to keep validation consistent.

export const BUSINESS_RULES = {
	usuario: {
		nombre: { min: 1, max: 50, trim: true },
		email: { max: 120, regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, lowercase: true },
		password: {
			min: 6,
			max: 30,
			requireUppercase: true,
			requireLowercase: true,
			requireDigit: true,
			requireSpecial: true,
			specialChars: "!@#$%^&*()_+-=[]{}';:\\|,.<>/?",
		},
	},

	departamento: {
		nombre: { min: 1, max: 100, trim: true },
		direccion: { min: 5, max: 100, trim: true },
		descripcion: { min: 0, max: 200, trim: true },
		precio_mensual: { min: 0, max: 999999.99 },
	},

	pago: {
		comprobante: {
			maxSize: 5 * 1024 * 1024,
			allowedMimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp"],
			allowedExtensions: [".png", ".jpg", ".jpeg", ".gif", ".webp"],
		},
		recibo: {
			maxSize: 5 * 1024 * 1024,
			allowedMimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf"],
			allowedExtensions: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf"],
		},
		notas: { max: 200 },
	},

	inquilino: {
		nombre: { min: 1, max: 100, trim: true },
		dni: { regex: /^[0-9]{8}$|^[0-9]{11}$/ },
		email: { max: 120, regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
		telefono: { regex: /^[0-9\+\-\(\)\s]+$/, max: 20 },
	},

	propietario: {
		nombre: { min: 1, max: 100, trim: true },
		dni: { regex: /^[0-9]{8}$|^[0-9]{11}$/ },
		email: { max: 120, regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
		telefono: { regex: /^[0-9\+\-\(\)\s]+$/, max: 20 },
	},
};

export const BR = BUSINESS_RULES;

export default BUSINESS_RULES;
