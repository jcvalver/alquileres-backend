import { JwtUser } from "../middlewares/auth";

export function pagosScopeWhere(user: JwtUser) {
  if (user.rol === "propietario") {
    return {
      contratos: {
        departamentos: {
          propietario_id: BigInt(user.propietarioId || user.userId),
        },
      },
    };
  }

  if (user.rol === "inquilino") {
    return {
      contratos: {
        inquilinos: {
          usuario_id: BigInt(user.userId),
        },
      },
    };
  }

  return {};
}

export function contratosScopeFromUser(user: JwtUser) {
  if (user.rol === "propietario") {
    return {
      departamentos: {
        propietario_id: BigInt(user.propietarioId || user.userId),
      },
    };
  }

  if (user.rol === "inquilino") {
    return {
      inquilinos: {
        usuario_id: BigInt(user.userId),
      },
    };
  }

  return {};
}
