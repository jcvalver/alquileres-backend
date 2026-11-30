-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'propietario', 'inquilino');

-- CreateTable
CREATE TABLE "contratos" (
    "id" BIGSERIAL NOT NULL,
    "departamento_id" BIGINT NOT NULL,
    "inquilino_id" BIGINT NOT NULL,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE,
    "monto_mensual" DECIMAL(12,2) NOT NULL,
    "dia_vencimiento" INTEGER NOT NULL DEFAULT 5,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "propietario_id" BIGINT,
    "creado_por" BIGINT,
    "activo" BOOLEAN DEFAULT true,
    "estado_id" INTEGER NOT NULL,

    CONSTRAINT "contratos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departamentos" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "direccion" VARCHAR(255),
    "descripcion" TEXT,
    "precio_mensual" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "propietario_id" BIGINT,
    "creado_por" BIGINT,
    "estado_id" INTEGER NOT NULL,

    CONSTRAINT "departamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estados_contrato" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "descripcion" TEXT,
    "color_hex" VARCHAR(7),
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "estados_contrato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estados_departamento" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "descripcion" TEXT,
    "color_hex" VARCHAR(7),
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "estados_departamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estados_pago" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "descripcion" TEXT,
    "color_hex" VARCHAR(7),
    "orden" INTEGER NOT NULL DEFAULT 0,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "estados_pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquilinos" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "apellido" VARCHAR(120),
    "dni" VARCHAR(20) NOT NULL,
    "telefono" VARCHAR(20),
    "correo" VARCHAR(120),
    "direccion" VARCHAR(255),
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuario_id" BIGINT,
    "propietario_id" BIGINT,
    "creado_por" BIGINT,
    "activo" BOOLEAN DEFAULT true,

    CONSTRAINT "inquilinos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagos" (
    "id" BIGSERIAL NOT NULL,
    "contrato_id" BIGINT NOT NULL,
    "periodo" DATE NOT NULL,
    "monto_esperado" DECIMAL(12,2) NOT NULL,
    "monto_pagado" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "metodo" VARCHAR(50),
    "estado_id" INTEGER NOT NULL,
    "fecha_pago" TIMESTAMP(6),
    "notas" TEXT,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipo_pago_id" INTEGER,
    "comprobante_pago" VARCHAR(255),
    "recibo_pago" VARCHAR(255),
    "creado_por" BIGINT,
    "propietario_id" BIGINT,

    CONSTRAINT "pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "propietarios" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "dni" VARCHAR(20),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "telefono" VARCHAR(50),
    "correo" VARCHAR(150),
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuario_id" BIGINT,
    "creado_por" BIGINT,

    CONSTRAINT "propietarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "descripcion" TEXT,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tipos_pago" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "descripcion" TEXT,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tipos_pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "creado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "rol_id" BIGINT,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_contratos_activo" ON "contratos"("activo");

-- CreateIndex
CREATE INDEX "idx_contratos_creado_por" ON "contratos"("creado_por");

-- CreateIndex
CREATE INDEX "idx_contratos_dep" ON "contratos"("departamento_id");

-- CreateIndex
CREATE INDEX "idx_contratos_estado_id" ON "contratos"("estado_id");

-- CreateIndex
CREATE INDEX "idx_contratos_inq" ON "contratos"("inquilino_id");

-- CreateIndex
CREATE INDEX "idx_contratos_propietario_id" ON "contratos"("propietario_id");

-- CreateIndex
CREATE INDEX "idx_departamentos_activo_estado" ON "departamentos"("estado_id");

-- CreateIndex
CREATE INDEX "idx_departamentos_creado_por" ON "departamentos"("creado_por");

-- CreateIndex
CREATE INDEX "idx_departamentos_estado_id" ON "departamentos"("estado_id");

-- CreateIndex
CREATE INDEX "idx_departamentos_propietario_id" ON "departamentos"("propietario_id");

-- CreateIndex
CREATE UNIQUE INDEX "estados_contrato_nombre_key" ON "estados_contrato"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "estados_departamento_nombre_key" ON "estados_departamento"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "estados_pago_nombre_key" ON "estados_pago"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "inquilinos_dni_key" ON "inquilinos"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "inquilinos_correo_key" ON "inquilinos"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "inquilinos_usuario_id_key" ON "inquilinos"("usuario_id");

-- CreateIndex
CREATE INDEX "idx_inquilinos_activo" ON "inquilinos"("activo");

-- CreateIndex
CREATE INDEX "idx_inquilinos_creado_por" ON "inquilinos"("creado_por");

-- CreateIndex
CREATE INDEX "idx_pagos_contrato" ON "pagos"("contrato_id");

-- CreateIndex
CREATE INDEX "idx_pagos_creado_por" ON "pagos"("creado_por");

-- CreateIndex
CREATE INDEX "idx_pagos_estado" ON "pagos"("estado_id");

-- CreateIndex
CREATE INDEX "idx_pagos_periodo" ON "pagos"("periodo" DESC);

-- CreateIndex
CREATE INDEX "idx_pagos_propietario_id" ON "pagos"("propietario_id");

-- CreateIndex
CREATE INDEX "idx_pagos_propietario_periodo" ON "pagos"("propietario_id", "periodo" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_pago_periodo" ON "pagos"("contrato_id", "periodo", "tipo_pago_id");

-- CreateIndex
CREATE UNIQUE INDEX "unq_propietario_usuario" ON "propietarios"("usuario_id");

-- CreateIndex
CREATE INDEX "idx_propietarios_creado_por" ON "propietarios"("creado_por");

-- CreateIndex
CREATE UNIQUE INDEX "roles_nombre_key" ON "roles"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "tipos_pago_nombre_key" ON "tipos_pago"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_departamento_id_fkey" FOREIGN KEY ("departamento_id") REFERENCES "departamentos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_inquilino_id_fkey" FOREIGN KEY ("inquilino_id") REFERENCES "inquilinos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "fk_contrato_creado_por" FOREIGN KEY ("creado_por") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "fk_contrato_estado" FOREIGN KEY ("estado_id") REFERENCES "estados_contrato"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "fk_contrato_propietario" FOREIGN KEY ("propietario_id") REFERENCES "propietarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "departamentos" ADD CONSTRAINT "fk_departamento_creado_por" FOREIGN KEY ("creado_por") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "departamentos" ADD CONSTRAINT "fk_departamento_estado" FOREIGN KEY ("estado_id") REFERENCES "estados_departamento"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "departamentos" ADD CONSTRAINT "fk_departamento_propietario" FOREIGN KEY ("propietario_id") REFERENCES "propietarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inquilinos" ADD CONSTRAINT "fk_inquilino_creado_por" FOREIGN KEY ("creado_por") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inquilinos" ADD CONSTRAINT "fk_inquilino_propietario" FOREIGN KEY ("propietario_id") REFERENCES "propietarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inquilinos" ADD CONSTRAINT "inquilinos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "fk_pago_creado_por" FOREIGN KEY ("creado_por") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "fk_pago_propietario" FOREIGN KEY ("propietario_id") REFERENCES "propietarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_estado_id_fkey" FOREIGN KEY ("estado_id") REFERENCES "estados_pago"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_tipo_pago_id_fkey" FOREIGN KEY ("tipo_pago_id") REFERENCES "tipos_pago"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "propietarios" ADD CONSTRAINT "fk_propietario_creado_por" FOREIGN KEY ("creado_por") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "propietarios" ADD CONSTRAINT "fk_propietario_usuario" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "fk_usuario_rol" FOREIGN KEY ("rol_id") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

