# 🚀 GUÍA RÁPIDA: COMANDOS DE BASE DE DATOS

## Referencia Rápida de Comandos Prisma

### 📍 Ubicación
Todos los comandos se ejecutan desde: `backend/`

```bash
cd backend
```

---

## 🔄 WORKFLOW DEV → PROD

### 1️⃣ Durante Desarrollo (Local)

```bash
# Iniciar BD local y aplicar migraciones
npx prisma migrate reset
# ↓ Borra todo, aplica migraciones, ejecuta seeders

# O si BD ya existe:
npx prisma migrate deploy
# ↓ Solo aplica migraciones faltantes

# Ver datos en UI visual
npx prisma studio
# ↓ Abre http://localhost:5555

# Después de cambiar schema.prisma:
npx prisma migrate dev --name "descripcion_cambio"
# ↓ Crea migración, aplica, genera tipos

# Verificar estado
npx prisma migrate status
# ↓ Muestra migraciones aplicadas vs pendientes
```

### 2️⃣ Pre-Deploy (Validación Local)

```bash
# Sincronizar todo
npm run db:sync
# ↓ Ejecuta: generate + tipos + status

# Validación completa
npm run db:check:pre-deploy
# ↓ Script que verifica TODO antes de deploy

# Ver estado de migraciones
npm run db:migrate:status
# ↓ Detallado con --verbose

# Compilar TypeScript
npm run build
# ↓ Verifica que tipos están correctos
```

### 3️⃣ Deployment (Production)

```bash
# Push a GitHub
git push origin main

# Railway hace esto automáticamente:
npm install
npm run build
npm start
# ↓ En npm start ocurre: prisma migrate deploy

# Verificar en producción
curl https://tu-backend.up.railway.app/api/health
# ↓ { "status": "ok" }

# Ejecutar seeders (SOLO si BD está vacía)
DATABASE_URL="..." npm run db:seed
```

---

## 📋 COMANDOS AGRUPADOS POR CASO

### Caso: "Quiero cambiar la BD"

```bash
# 1. Editar schema.prisma
nano prisma/schema.prisma

# 2. Crear migración
npx prisma migrate dev --name "nombre_cambio"

# 3. Revisar SQL generado
cat prisma/migrations/[timestamp]_nombre_cambio/migration.sql

# 4. Test
npm run dev

# 5. Commit
git add prisma/
git commit -m "feat: nombre_cambio"
git push origin develop
```

### Caso: "Tengo Migration Drift"

```bash
# 1. Ver estado
npx prisma migrate status

# 2. Aplicar migraciones faltantes
npx prisma migrate deploy

# 3. Verificar
npx prisma migrate status
# Esperado: "All migrations have been applied"

# Si sigue con drift:
npx prisma migrate status --verbose
# Buscar qué migración falta
```

### Caso: "Resetear BD Local Completamente"

```bash
# ⚠️ SOLO EN DESARROLLO - BORRA TODOS LOS DATOS

npx prisma migrate reset
# ↓
# 1. Borra BD
# 2. Crea BD nueva
# 3. Aplica todas las migraciones
# 4. Ejecuta seeders
# 5. Listos datos de test
```

### Caso: "Aplicar Solo Migraciones Sin Seed"

```bash
npm run db:reset
# Equivalente a: prisma migrate reset --skip-seed
```

### Caso: "Ejecutar Seeders"

```bash
# En desarrollo (con .env local)
npm run db:seed
# O con DATABASE_URL remota
DATABASE_URL="..." npm run db:seed
```

### Caso: "Ver Datos en Interfaz Visual"

```bash
npm run db:migrate:status
# Primero asegura migraciones aplicadas

npx prisma studio
# Browser: http://localhost:5555
# - Inspeccionar tablas
# - Ver relaciones
# - Crear/editar/eliminar datos
```

### Caso: "Compilar para Producción"

```bash
npm run build
# ↓
# 1. npx prisma generate (tipos)
# 2. tsc (compila TypeScript)
# 3. dist/ listos para Railway
```

### Caso: "Verificar Todo Está OK"

```bash
npm run db:sync
# ↓ Ejecuta:
#   1. npm run db:validate (tipos)
#   2. npm run db:migrate:status (migraciones)
#
# Si sale ✅ → OK desplegar
```

---

## 🎯 COMANDOS MÁS ÚTILES

| Comando | Qué Hace | Cuándo Usarlo |
|---------|----------|--------------|
| `npx prisma migrate dev` | Crear + aplicar migración | Después de cambiar schema.prisma |
| `npx prisma migrate status` | Ver estado de migraciones | Cualquier momento |
| `npx prisma migrate deploy` | Aplicar migraciones faltantes | En prod (automático en npm start) |
| `npx prisma migrate reset` | Resetear BD local | Dev: borrar todo y empezar |
| `npx prisma studio` | Ver datos en interfaz | Inspeccionar/editar datos |
| `npx prisma generate` | Regenerar tipos TypeScript | Después de cambiar schema |
| `npm run db:sync` | Validar TODO antes de deploy | Antes de cada push a prod |
| `npm run db:check:pre-deploy` | Checklist completo | Pre-deployment final |
| `npm run build` | Compilar TypeScript | Test que tipos están OK |

---

## 🔧 SCRIPTS AGREGADOS AL package.json

```json
{
  "scripts": {
    "db:migrate:dev": "prisma migrate dev",
    "db:migrate:status": "prisma migrate status --verbose",
    "db:reset": "prisma migrate reset --skip-seed",
    "db:reset:seed": "prisma migrate reset",
    "db:validate": "prisma generate && tsc --noEmit",
    "db:sync": "npm run db:validate && npm run db:migrate:status",
    "db:check:pre-deploy": "bash scripts/pre-deploy-db-check.sh",
    "db:seed": "ts-node prisma/seed.ts"
  }
}
```

### Ejemplos de Uso

```bash
# Crear migración con nombre
npm run db:migrate:dev -- --name "add_email_to_users"

# Ver estado detallado
npm run db:migrate:status

# Resetear y no correr seeders
npm run db:reset

# Resetear y sí correr seeders
npm run db:reset:seed

# Validar tipos e migraciones
npm run db:sync

# Checklist completo (antes de deploy)
npm run db:check:pre-deploy

# Seeders
npm run db:seed
```

---

## 📖 MIGRACIONES: OPERACIONES COMUNES

### Agregar Columna a Tabla

```prisma
// schema.prisma
model usuarios {
  id       BigInt   @id @default(autoincrement())
  email    String   @unique
  telefono String?  @db.VarChar(20)  // ← NUEVA
}
```

```bash
npx prisma migrate dev --name "add_phone_to_usuarios"
# Genera:
# ALTER TABLE "usuarios" ADD COLUMN "telefono" VARCHAR(20);
```

### Cambiar Tipo de Columna

```prisma
// schema.prisma - ANTES
model usuarios {
  rol String  @db.VarChar(30)
}

// schema.prisma - DESPUÉS
model usuarios {
  rol Role  // Enum
}

enum Role {
  admin
  propietario
  inquilino
}
```

```bash
npx prisma migrate dev --name "change_rol_to_enum"
# Genera migración que:
# 1. CREATE TYPE "Role" AS ENUM (...)
# 2. ALTER TABLE "usuarios" ... CAST AS "Role"
```

### Agregar Index

```prisma
// schema.prisma
model pagos {
  id           BigInt @id
  periodo      DateTime @db.Date
  
  @@index([periodo(sort: Desc)], map: "idx_pagos_periodo")  // ← NUEVO
}
```

```bash
npx prisma migrate dev --name "add_index_pagos_periodo"
# Genera:
# CREATE INDEX "idx_pagos_periodo" ON "pagos" ("periodo" DESC);
```

### Crear Relación

```prisma
// schema.prisma
model pagos {
  id          BigInt
  tipo_pago_id Int?
  tipos_pago  tipos_pago? @relation(fields: [tipo_pago_id], references: [id])
}
```

```bash
npx prisma migrate dev --name "add_tipos_pago_relation"
```

---

## 🚨 RESOLVER PROBLEMAS COMUNES

### Problema: "Type 'X' does not have property 'Y'"

```bash
# Solución: Regenerar tipos
npx prisma generate

# Si persiste:
rm -rf node_modules/.prisma
npx prisma generate
npm run build
```

### Problema: "Migration failed"

```bash
# Ver errores detallados
npx prisma migrate status --verbose

# Si es por BD corrupted:
# ⚠️ SOLO EN DEV:
npx prisma migrate reset

# En PROD: contactar a admin
```

### Problema: "Cannot find column X"

```bash
# Schema.prisma tiene columna, pero BD no

# Aplicar migraciones pendientes:
npx prisma migrate deploy

# Si sigue:
npx prisma migrate status --verbose
```

### Problema: "Connection refused"

```bash
# Verificar DATABASE_URL
echo $DATABASE_URL

# Verificar PostgreSQL está corriendo
# Si local: sudo systemctl start postgresql (Linux)
# Si Railway: revisar que PostgreSQL service está activo

# Test conexión:
psql $DATABASE_URL -c "SELECT 1"
```

---

## 📊 FLUJO VISUAL

```
DESARROLLO LOCAL:
  1. git checkout -b feature/cambio
  2. Editar schema.prisma
  3. npx prisma migrate dev --name "cambio"
  4. npm run dev → test
  5. git add + commit + push
     ↓
VALIDACIÓN:
  6. npm run db:sync → verificar TODO OK
  7. npm run db:check:pre-deploy
     ↓
DEPLOYMENT:
  8. GitHub merge a main
  9. Railway auto-deploy
 10. npm start → prisma migrate deploy → servidor
 11. curl /api/health → ✅
```

---

## 🔗 REFERENCIAS

- **Estrategia Completa:** Ver [DATABASE_STRATEGY.md](./DATABASE_STRATEGY.md)
- **Checklist Deployment:** Ver [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md)
- **Docs Prisma:** https://www.prisma.io/docs/orm/reference/prisma-cli-reference
- **Migraciones Prisma:** https://www.prisma.io/docs/orm/prisma-migrate/understanding-prisma-migrate

---

## 💡 TIPS PRO

1. **Siempre revisar SQL antes de aplicar**
   ```bash
   cat prisma/migrations/[timestamp]_/migration.sql
   # Asegúrate que SQL está correcto
   ```

2. **Commitmea migraciones y schema juntos**
   ```bash
   git add prisma/schema.prisma prisma/migrations/
   git commit -m "feat: ..."
   ```

3. **En producción: NUNCA resetear**
   ```bash
   # ❌ NUNCA: npx prisma migrate reset (en PROD)
   # ✅ SIEMPRE: npx prisma migrate deploy
   ```

4. **Backup before major changes**
   ```bash
   # Railway PostgreSQL auto-backupea
   # Pero documenta cambios críticos
   ```

5. **Test migraciones localmente primero**
   ```bash
   # Crear en dev local, test, puis desploy
   ```

---

**Última Actualización:** Nov 3, 2026  
**Versión:** 1.0  
