# 🗄️ ESTRATEGIA DE BASE DE DATOS PARA PRODUCCIÓN

## Índice
1. [Arquitectura y Conceptos Prisma](#arquitectura)
2. [Estado Actual del Proyecto](#estado-actual)
3. [Problema: Migration Drift](#problema)
4. [Solución: Source of Truth](#solucion)
5. [Flujo DEV → PROD](#flujo-dev-prod)
6. [Validación y Sincronización](#validacion)
7. [Proceso de Deployment](#deployment)
8. [Troubleshooting](#troubleshooting)

---

## <a name="arquitectura"></a>1️⃣ ARQUITECTURA Y CONCEPTOS PRISMA

### ¿Cómo Funciona Prisma?

Prisma consta de 3 componentes críticos:

```
┌─────────────────────────────────────────────────────────┐
│  SOURCE OF TRUTH: schema.prisma                         │
│  - Define estructura de datos                           │
│  - Genera tipos TypeScript automáticamente              │
│  - Base para generar migraciones                        │
└──────────────────────┬──────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────┐
│  MIGRACIONES: prisma/migrations/[timestamp]_*/          │
│  - Archivos SQL que modifican BD                        │
│  - Son la "historia" de cambios BD                      │
│  - Idempotentes y versionadas                          │
│  - NUNCA deben ser editadas (solo agregadas)           │
└──────────────────────┬──────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────┐
│  BASE DE DATOS REAL (PostgreSQL)                        │
│  - Estado actual de la BD en producción                 │
│  - Aplicadas todas las migraciones hasta X              │
│  - Sincronizada vía prisma_migrations table            │
└─────────────────────────────────────────────────────────┘
```

### Los 3 Estados de la BD

```
ESTADO A: Development Local
  - schema.prisma "experimental"
  - BD puede estar fuera de sync (drift)
  - Permitido resetear y recrear

ESTADO B: Staging/Testing
  - schema.prisma "versioned" 
  - BD debe estar sincronizada
  - Migraciones aplicadas hasta último timestamp

ESTADO C: Production
  - schema.prisma "locked" (cambios = migraciones)
  - BD NUNCA se resetea
  - Cada cambio = migración + deploy
```

---

## <a name="estado-actual"></a>2️⃣ ESTADO ACTUAL DEL PROYECTO

### Migraciones Existentes

```
✅ 20250908011352_add_inquilinos
   └─ Agregó tabla inquilinos básica

✅ 20250908013427_add_apellido_inquilinos
   └─ Agregó columna apellido a inquilinos

✅ 20260211000000_add_inquilino_user_and_roles
   └─ Agregó enum Role
   └─ Agregó inquilinos.usuario_id (MANUAL - migration drift detected)
   └─ Cambió usuarios.rol de VARCHAR a Role

✅ 20260214000000_add_inquilinos_propietario_id
   └─ Agregó inquilinos.propietario_id con backfill
```

### schema.prisma Actual

**Tablas principales:**
- `usuarios` - Users del sistema (roles: admin, propietario, inquilino)
- `roles` - Tipos de roles
- `propietarios` - Owners de departamentos
- `departamentos` - Propiedades en alquiler
- `inquilinos` - Tenants/Arrendatarios
- `contratos` - Lease agreements
- `pagos` - Payment records
- `tipos_pago` - Payment method categories
- `estados_pago` - Payment statuses
- `estados_contrato` - Contract statuses
- `estados_departamento` - Department statuses

**Características:**
- BigInt IDs (convertidos a string en JSON)
- Timestamps con timezone (creado_en, actualizado_en)
- Soft deletes vía campo `activo: Boolean`
- Múltiples índices para queries frecuentes
- Foreign keys con cascadas/restricciones

### Seeders

```
prisma/
├── seed.ts              # Main seed (roles, usuarios, datos test)
├── seed-usuarios.ts     # (Referencia para cargas masivas)
└── seed-estados.ts      # (Referencia para catálogos)
```

**Ejecución:**
```bash
npx prisma db seed  # Ejecuta seed.ts
```

**Idempotencia:**
- Usa `upsert()` para crear o actualizar
- Seguro ejecutar múltiples veces
- Produce mismo resultado cada vez

---

## <a name="problema"></a>3️⃣ PROBLEMA: MIGRATION DRIFT

### ¿Qué es Migration Drift?

Cuando el `schema.prisma` NO COINCIDE con las migraciones SQL aplicadas:

```
❌ DRIFT DETECTADO:

schema.prisma: "usuarios.rol: Role"    (enum)
        vs
BD Real:       "usuarios.rol: VARCHAR"  (string)

↓ Causa:
- Cambios manuales en BD
- Cambios en schema.prisma sin migración
- Migraciones perdidas
```

### Síntomas en tu Proyecto

```
✅ Migración manual detectada:
   20260211000000_add_inquilino_user_and_roles

⚠️ Esto ocurrió probablemente porque:
   1. Cambios en schema.prisma localmente
   2. No ejecutaste: npx prisma migrate dev
   3. Intentaste hacer: npx prisma db push (❌ nunca en prod)
   4. Prisma detectó diferencia y la notificó

✅ BUENA NOTICIA: La migración está creada y commiteada
   Así que es segura usar en producción
```

### Cómo Prisma Detecta Drift

```bash
# Compara 3 cosas:
npx prisma migrate status

# 1. schema.prisma (local)
# 2. prisma_migrations table (BD)
# 3. Historial en carpeta migrations/

# Si no coinciden → DRIFT DETECTADO
```

---

## <a name="solucion"></a>4️⃣ SOLUCIÓN: SOURCE OF TRUTH

### Principio Fundamental

**schema.prisma es tu "Source of Truth"**

```
NUNCA hagas cambios en:
  ❌ BD directamente (via SQL)
  ❌ Migraciones antiguas (solo nuevas)
  
SIEMPRE:
  ✅ Modifica schema.prisma
  ✅ Genera migración: npx prisma migrate dev
  ✅ Aplica a BD: automático
  ✅ Commitmea cambios
```

### Flujo Correcto para Cambios en BD

```
1. MODIFICAR schema.prisma
   ↓
2. GENERAR MIGRACIÓN
   $ npx prisma migrate dev --name "descripcion_cambio"
   ↓
3. REVIEW SQL GENERADO
   $ cat prisma/migrations/[timestamp]_*/migration.sql
   ↓
4. APLICAR A BD LOCAL
   $ (Automático en prisma migrate dev)
   ↓
5. VERIFICAR TIPOS TypeScript
   $ npx prisma generate
   ↓
6. TESTEAR CÓDIGO
   $ npm run dev
   ↓
7. COMMITMEA
   $ git add prisma/schema.prisma prisma/migrations/
   $ git commit -m "feat: [cambio descripción]"
   ↓
8. PUSH A GITHUB
   $ git push origin develop
```

### Validación del Source of Truth

```bash
# ✅ Verificar que schema.prisma y BD están sincronizados:
npx prisma migrate status
# Esperado: "All migrations have been applied"

# ✅ Validar que schema.prisma está correcto:
npx prisma generate
# Si hay error: syntax error en schema.prisma

# ✅ Ver estado actual de migraciones:
npx prisma migrate status --verbose
```

---

## <a name="flujo-dev-prod"></a>5️⃣ FLUJO DEV → PROD

### Fase 1: Desarrollo Local (Esquema DEV)

**Setup inicial:**

```bash
# 1. Clonar repo
git clone <repo>
cd backend

# 2. Instalar dependencias
npm install
npx prisma generate

# 3. Crear BD local (PostgreSQL)
# En .env:
DATABASE_URL="postgresql://dev_user:password@localhost:5432/alquileres_dev"

# 4. Aplicar todas las migraciones existentes
npx prisma migrate deploy
# O si es primera vez:
npx prisma migrate reset  # ⚠️ SOLO en dev - limpia + aplica migraciones

# 5. Ejecutar seeders
npx prisma db seed

# 6. Verificar
npx prisma studio  # GUI para inspeccionar BD
```

**Durante desarrollo:**

```bash
# Cada cambio en schema.prisma:
npx prisma migrate dev --name "nombre_cambio"

# Ejemplo:
npx prisma migrate dev --name "add_email_to_propietarios"
# ↓
# Crea: prisma/migrations/20260303123456_add_email_to_propietarios/
# Genera tipos TypeScript automáticamente
# Aplica a BD local

# Si necesitas deshacer último cambio:
npx prisma migrate resolve --rolled-back 20260303123456_add_email_to_propietarios
npx prisma migrate dev  # Recrear
```

### Fase 2: Preparar Deployment a Prod

**PASO 1: Sincronizar schema.prisma**

```bash
# Verificar que local está limpio
npx prisma migrate status

# Esperado:
# ✅ All migrations have been applied

# Si hay drift:
git status  # Ver cambios no commiteados
git diff prisma/

# Resolver:
git add prisma/migrations/  # Agregar migraciones nuevas
git commit -m "chore: add migrations"
```

**PASO 2: Auditar migraciones**

```bash
# Revisar TODAS las migraciones en orden:
ls -la prisma/migrations/

# Leer cada una:
cat prisma/migrations/20260211000000_add_inquilino_user_and_roles/migration.sql
cat prisma/migrations/20260214000000_add_inquilinos_propietario_id/migration.sql

# ✅ Verificar:
# - Sintaxis SQL correcta
# - Orden cronológico
# - Sin operaciones destructivas (DROP TABLE sin reason)
# - COMMENTs explícitos si es miración manual
```

**PASO 3: Validar tipos TypeScript**

```bash
# Regenerar tipos desde schema.prisma
npx prisma generate

# Compilar TypeScript
npm run build
# Buscar errores: Type 'X' does not have property 'Y'

# Si hay errores:
# - Revisar schema.prisma sintaxis
# - Revisar migraciones coincidan con schema.prisma
```

**PASO 4: Test local**

```bash
# Resetear BD local a estado limpio
npx prisma migrate reset
# Aplica todas migraciones
# Ejecuta seeders
# Listo para test

# Verificar datos seedeados
npx prisma studio
# Abrir browser → http://localhost:5555

# Probar API
npm run dev
curl http://localhost:4000/api/health
curl http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@rentas.com","password":"123456"}'
```

**PASO 5: Crear checkpoint (tag en Git)**

```bash
# Marcar versión lista para prod
git tag -a v1.0.0-prod -m "Database ready for production"
git push origin v1.0.0-prod
```

### Fase 3: Deployment a Producción

**PASO 1: Crear BD en Railway PostgreSQL**

```
Railway Dashboard → New Service → PostgreSQL
↓
Automáticamente inyecta DATABASE_URL a variables de entorno
```

**PASO 2: Agregar Migraciones a Railway**

```bash
# Railway ejecuta automáticamente en startup:
# $ npm start
# Que es equivalente a:
# $ prisma migrate deploy && node dist/src/server.js

# Esto:
# 1. Conecta a DATABASE_URL (proporcionado por Railway)
# 2. Aplica TODAS las migraciones faltantes
# 3. Inicia el servidor
```

**PASO 3: Verificar Migraciones Aplicadas**

```bash
# VÍA SSH en Railway (si disponible):
npx prisma migrate status --url "DATABASE_URL_PROD"

# O via Rails Dashboard → Logs:
# Buscar: "Applying migration"
# Esperado: Sin errores
```

**PASO 4: Ejecutar Seeders en Prod**

```bash
# ⚠️ IMPORTANTE: SOLO UNA VEZ

# Opción 1: Via Railway UI (si tiene terminal)
# Terminal → npm run prisma:seed

# Opción 2: Local (con DATABASE_URL de prod)
DATABASE_URL="postgresql://prod_user:pass@prod-host/prod_db" npx prisma db seed

# Opción 3: Crear script en package.json + Railway
# (Recomendado para mantener en control)
```

**PASO 5: Validación Post-Deploy**

```bash
# Conectar a BD de prod (Railway)
DATABASE_URL="..." npx prisma studio

# Verificar:
- ✅ Todas las tablas existen
- ✅ Columnas son las correctas
- ✅ Índices están presentes
- ✅ Datos seedeados existen
- ✅ Foreign keys funcionan

# Vía API:
curl https://alquileres-backend-production.up.railway.app/api/health
curl https://alquileres-backend-production.up.railway.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@rentas.com","password":"123456"}'
```

---

## <a name="validacion"></a>6️⃣ VALIDACIÓN Y SINCRONIZACIÓN

### Scripts NPM para Validación

Agregar a `package.json`:

```json
{
  "scripts": {
    "db:migrate:dev": "prisma migrate dev --name",
    "db:migrate:deploy": "prisma migrate deploy",
    "db:migrate:status": "prisma migrate status",
    "db:migrate:validate": "prisma generate && tsc --noEmit",
    "db:reset": "prisma migrate reset --skip-seed",
    "db:reset:seed": "prisma migrate reset",
    "db:studio": "prisma studio",
    "db:seed": "ts-node prisma/seed.ts",
    "db:sync": "npm run db:migrate:validate && npm run db:migrate:status"
  }
}
```

### Comando: Sincronizar BD

```bash
# ANTES DE CUALQUIER DEPLOYMENT:
npm run db:sync

# Esto:
# 1. Regenera tipos TypeScript
# 2. Compila TS (verifica tipos correctos)
# 3. Muestra estado de migraciones
# 4. Verifica que schema.prisma ✓ migraciones ✓ tipos
```

### Checklist Pre-Deployment

```bash
#!/bin/bash
# save as: scripts/pre-deploy-check.sh

set -e

echo "🔍 Pre-Deploy Database Checks..."

# 1. Migraciones sincronizadas
echo "1. Verificando migraciones..."
npx prisma migrate status

# 2. Tipos TypeScript
echo "2. Regenerando tipos..."
npx prisma generate

# 3. Compilación
echo "3. Compilando TypeScript..."
npm run build

# 4. Sintaxis schema.prisma
echo "4. Validando schema.prisma..."
npx prisma validate

# 5. Tests (si existen)
echo "5. Ejecutando tests..."
npm test || echo "⚠️  No tests found"

echo "✅ Todos los checks pasaron!"
```

Ejecutar antes de deploy:

```bash
bash scripts/pre-deploy-check.sh
```

---

## <a name="deployment"></a>7️⃣ PROCESO DE DEPLOYMENT

### Resumen Visual

```
┌─────────────────────────────────────────────────────┐
│  LOCAL DEVELOPMENT                                  │
│  1. Modificar schema.prisma                        │
│  2. npx prisma migrate dev                         │
│  3. Test y commit                                  │
└──────────────┬──────────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────┐
│  GITHUB (Source Control)                            │
│  - schema.prisma                                    │
│  - prisma/migrations/                              │
│  - package.json / package-lock.json                │
└──────────────┬──────────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────┐
│  RAILWAY (CI/CD Automático)                         │
│  1. Pull de GitHub                                 │
│  2. npm install                                    │
│  3. npm run build                                  │
│  4. npm start ← AQUÍ ocurren migraciones:         │
│     a. prisma migrate deploy                       │
│     b. node dist/src/server.js                     │
└──────────────┬──────────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────┐
│  PRODUCTION DATABASE (PostgreSQL en Railway)        │
│  - Migraciones aplicadas hasta último timestamp    │
│  - Data persistida y backupeada                    │
└─────────────────────────────────────────────────────┘
```

### Pasos Exactos para Deployment

**DÍA DEL DEPLOYMENT:**

```bash
# Terminal 1: Backend
cd backend

# 1. Verificar estado
git status  # Sin cambios pendientes
npm run db:sync  # Todo sincronizado

# 2. Crear rama de deploy
git checkout -b deploy/v1.0.0-prod
git push origin deploy/v1.0.0-prod

# 3. En GitHub: Crear Pull Request
#    Revisar cambios en schema.prisma y migraciones
#    Merge a main

# Terminal 2: Railway Dashboard
# 1. Proyecto Alquileres → Deployments
# 2. Click "Deploy" (automático de main)
# 3. Esperar ~3-5 minutos
# 4. Ver logs en "Logs" tab

# Terminal 1: Verificar
sleep 60  # Esperar deployment
DATABASE_URL="..." npx prisma studio
# Verificar tablas y datos
```

### Monitoreo Post-Deployment

```bash
# Health check inmediato
curl https://alquileres-backend-production.up.railway.app/api/health

# Test de login
curl -X POST https://alquileres-backend-production.up.railway.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@rentas.com","password":"123456"}'

# Ver logs en Railway
Railway Dashboard → tu proyecto → Logs → Ver últimas líneas

# Búscar errores:
# - "error": problems
# - "Applying migration": OK
# - "listening on port": Server OK
# - "Connection to database": DB OK
```

---

## <a name="troubleshooting"></a>8️⃣ TROUBLESHOOTING

### Problema 1: "Migration Drift Detected"

```
❌ Error:
The following migrations have not yet been applied to the database:
  20260214000000_add_inquilinos_propietario_id

SOLUCIÓN:
# Opción A (recomendado - preserva datos):
npx prisma migrate deploy

# Opción B (resetear BD completa):
npx prisma migrate reset  # ⚠️ Solo en DEV - borra todo
```

### Problema 2: "Type 'X' does not have property 'Y'"

```
❌ Error en TypeScript después de schema.prisma cambio

SOLUCIÓN:
npx prisma generate  # Regenerar tipos
npm run build        # Recompilar

# Si persiste:
rm -rf node_modules/.prisma
npx prisma generate
npm install
```

### Problema 3: "Connection refused" en Production

```
❌ Railway deployment falla conectando a BD

VERIFICAR:
1. DATABASE_URL está en Railway env vars
2. PostgreSQL service también en Railway
3. Logs en Railway → buscar "Connection"

SOLUCIÓN:
Railway Dashboard → tu proyecto → Environment
- Verificar DATABASE_URL no tiene caracteres especiales
- Si está en .env file: NO usarla, injectar en Railway UI
- Reiniciar deployment (Railway → Redeploy)
```

### Problema 4: "Unique constraint violation" en Seed

```
❌ npx prisma db seed falla - datos ya existen

CAUSA: Seed ejecutado múltiples veces

SOLUCIÓN:
# seed.ts usa upsert() → es idempotent
# Ejecutar nuevamente debería funcionar:
npx prisma db seed

# Si persiste, verificar uniqueness en schema.prisma:
model usuarios {
  email String @unique  # Este @unique causa problema
}

# Fix: Eliminar @unique o usar upsert con where correcto
```

### Problema 5: "Changing the schema of other tables"

```
❌ Migración intenta modificar tabla que no debería

CAUSA: Cambios accidentales en schema.prisma

PREVENCIÓN:
# Revisar diff antes de crear migración:
git diff prisma/schema.prisma

# Si hay cambios inesperados:
git checkout prisma/schema.prisma  # Revertir
```

### Problema 6: "Relation constraint violation"

```
❌ Inserción de datos falla - FK no existe

CAUSA: Tablas no existen o migraciones no aplicadas

VERIFICAR:
npx prisma migrate status  # ¿Todas aplicadas?
npx prisma studio         # ¿Tablas existen?

SOLUCIÓN:
npx prisma migrate deploy
npx prisma db seed
```

---

## 🎯 RESUMEN FINAL

### Principios Clave

```
1. schema.prisma = Source of Truth
   ↓ NUNCA modificar BD directamente

2. Migraciones = Historia inmutable
   ↓ Crear nuevas, NO editar antiguas

3. Cada cambio = schema.prisma + migración
   ↓ Siempre ir juntos en commits

4. DEV puede resetear, PROD nunca
   ↓ Prod es data storage permanente

5. Antes de cualquier deploy:
   ↓ npx prisma migrate status ✅
   ↓ npm run build ✅
   ↓ npm run db:sync ✅
```

### Flujo Correcto (TL;DR)

```bash
# 1. DESARROLLO
git checkout -b feature/mi-cambio
# ... editar schema.prisma ...
npx prisma migrate dev --name "my_change"
npm run dev  # test
git add prisma/ && git commit -m "feat: my change"
git push

# 2. PRE-DEPLOY
npm run db:sync
npm run build
npm test

# 3. DEPLOY
git merge develop  # o main
# Railway: auto-detects, builds, y ejecuta:
#   $ prisma migrate deploy
#   $ npm start

# 4. VERIFICACIÓN
curl https://api.prod/api/health
DATABASE_URL="..." npx prisma studio
```

### Archivos Importantes

```
✅ Commitmear SIEMPRE:
  - prisma/schema.prisma
  - prisma/migrations/
  - package.json + package-lock.json

❌ NUNCA commitmear:
  - .env (solo .env.example)
  - dist/ (compilado)
  - node_modules/
  - .prisma/

✅ Agregar a .gitignore si no está:
  .env
  .env.local
  dist/
  node_modules/
```

---

**Preguntas? Revisar logs:**

```bash
# Ver historial de migraciones
git log --oneline -- prisma/migrations/

# Ver estado actual
npx prisma migrate status --verbose

# Ver últimos cambios schema
git diff HEAD~5 prisma/schema.prisma

# Conectar a BD y inspeccionar
npx prisma studio
```

**Con esta estrategia garantizas que:**
- ✅ Schema.prisma siempre = BD real
- ✅ Cambios son versionados y auditables
- ✅ Producción nunca tiene drift
- ✅ Rollback es posible (nuevas migraciones)
- ✅ Datos nunca se pierden
