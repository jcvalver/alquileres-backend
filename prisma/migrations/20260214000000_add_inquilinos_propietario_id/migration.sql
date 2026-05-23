-- Add propietario_id to inquilinos to separate ownership from inquilino login (usuario_id)

-- 1) Add column as nullable to allow backfill
ALTER TABLE "inquilinos" ADD COLUMN "propietario_id" BIGINT;

-- 2) Backfill: if usuario_id was previously used as owner id, copy it
UPDATE "inquilinos"
SET "propietario_id" = "usuario_id"
WHERE "propietario_id" IS NULL AND "usuario_id" IS NOT NULL;

-- 3) Enforce NOT NULL (after backfill)
ALTER TABLE "inquilinos" ALTER COLUMN "propietario_id" SET NOT NULL;

-- 4) Add FK to usuarios
ALTER TABLE "inquilinos"
ADD CONSTRAINT "inquilinos_propietario_id_fkey"
FOREIGN KEY ("propietario_id") REFERENCES "usuarios"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

-- 5) Add index
CREATE INDEX "idx_inquilinos_propietario" ON "inquilinos"("propietario_id");
