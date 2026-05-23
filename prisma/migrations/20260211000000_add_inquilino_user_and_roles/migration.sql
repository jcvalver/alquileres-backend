-- This migration was created manually due to migration drift in local development DB.
-- It matches the changes introduced in prisma/schema.prisma:
-- - Add Role enum
-- - Change usuarios.rol from VARCHAR to Role
-- - Add inquilinos.usuario_id (unique) + FK to usuarios

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'propietario', 'inquilino');

-- AlterTable
ALTER TABLE "inquilinos" ADD COLUMN     "usuario_id" BIGINT;

-- AlterTable
ALTER TABLE "usuarios" DROP COLUMN "rol",
ADD COLUMN     "rol" "Role" NOT NULL DEFAULT 'admin';

-- CreateIndex
CREATE UNIQUE INDEX "inquilinos_usuario_id_key" ON "inquilinos"("usuario_id");

-- AddForeignKey
ALTER TABLE "inquilinos" ADD CONSTRAINT "inquilinos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
