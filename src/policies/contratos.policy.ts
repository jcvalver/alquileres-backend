import { UserRole } from "../middlewares/auth";

export function contratosScopeWhere(rol: UserRole, userId: string, propietarioId?: string | null) {
  const userIdBig = BigInt(userId);

  if (rol === "admin") return {};

  if (rol === "propietario") {
    // Prefer explicit propietarioId from JWT, fallback to userId for backward compatibility.
    const propIdBig = propietarioId ? BigInt(propietarioId) : userIdBig;
    return {
      inquilinos: {
        propietario_id: propIdBig,
      },
    };
  }

  // inquilino: only sees their own contract history
  return {
    inquilinos: {
      usuario_id: userIdBig,
    },
  };
}
