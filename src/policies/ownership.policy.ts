import { JwtUser } from "../middlewares/auth";
import { prisma } from "../prisma";

export function getPropietarioScopeId(user: JwtUser): bigint {
  return BigInt(user.propietarioId || user.userId);
}

export async function findPropietarioIdByUsuario(userId: string): Promise<bigint | null> {
  const prop = await prisma.propietarios.findFirst({
    where: { usuario_id: BigInt(userId) },
    select: { id: true },
  });

  return prop?.id || null;
}
