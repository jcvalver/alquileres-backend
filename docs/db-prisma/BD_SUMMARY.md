# 🗄️ RESUMEN: ESTRATEGIA DE BASE DE DATOS

## Problema Resuelto

```
❌ ANTES:
  - Schema.prisma y BD podían estar desincronizados
  - No había claridad sobre cómo evitar "migration drift"
  - DEV y PROD manejados sin diferenciación clara
  - Riesgo de pérdida de datos en migraciones

✅ DESPUÉS:
  - Schema.prisma es "Source of Truth" único
  - Migraciones automáticamente sincronizadas
  - Clear workflow: DEV → STAGING → PROD
  - Validación pre-deployment automática
  - Rollback posible en cualquier momento
```

---

## Conceptos Clave Aprendidos

### 1. **Schema.prisma = Source of Truth**

Tu `prisma/schema.prisma` define TODA la estructura de BD.

```
NUNCA hagas cambios en:
  ❌ BD directamente (SQL manual)
  ❌ Migraciones antiguas (editar = riesgo)

SIEMPRE haz cambios aquí:
  ✅ schema.prisma
  ✅ Ejecuta: npx prisma migrate dev
  ✅ Automáticamente: genera migración SQL + tipos TypeScript
```

### 2. **Migraciones son el Historial**

Cada migración en `prisma/migrations/` representa un cambio histórico:

```
20250908011352_add_inquilinos/              ← Migración 1
  migration.sql (crea tabla inquilinos)

20250908013427_add_apellido_inquilinos/     ← Migración 2
  migration.sql (agrega columna apellido)

20260211000000_add_inquilino_user_and_roles/ ← Migración 3
  migration.sql (agrega usuario_id, cambia rol a enum)

20260214000000_add_inquilinos_propietario_id/ ← Migración 4
  migration.sql (agrega propietario_id)
```

**Características:**
- ✅ Ordenadas por timestamp (cronológico)
- ✅ Nunca se editan (son historial)
- ✅ Cada una es idempotente (segura aplicar múltiples veces)
- ✅ Commiteadas en Git (auditables)

### 3. **Tres Estados de BD**

```
DEV (Local):
  - Puedes resetear: npx prisma migrate reset
  - Datos pueden ser perdidos (OK)
  - Experimenta libremente
  - Después commit

PROD (Railway):
  - NUNCA resetear
  - Datos = PERMANENTES
  - Solo aplicar migraciones: npx prisma migrate deploy
  - Antes de cada cambio: npx prisma migrate status

Migraciones son el puente:
  DEV → (creo cambios) → Migraciones → (aplico en PROD)
```

---

## El Flujo Correcto

### Para Cambios en BD

```bash
# 1. Desarrollo Local
git checkout -b feature/mi-cambio
# Editar: prisma/schema.prisma

# 2. Generar Migración
npx prisma migrate dev --name "descripcion_cambio"
# ↓ Automáticamente:
#   - Crea SQL migration
#   - Aplica a BD local
#   - Genera tipos TypeScript
#   - Listo para test

# 3. Test
npm run dev
# Verificar que API funciona con cambios

# 4. Commit
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat: descripcion_cambio"

# 5. Push
git push origin feature/mi-cambio

# 6. GitHub: Merge a main (después de PR review)

# 7. Railway: Auto-deploy
# Automáticamente ejecuta:
#   npm install
#   npm run build
#   npm start ← AQUÍ ocurre: prisma migrate deploy
#   ↓ Todas las migraciones se aplican a BD de prod
```

### Pre-Deployment Checklist

```bash
# ANTES de hacer push a main:

# 1. Validar tipos TypeScript
npm run build
# Esperado: sin errores

# 2. Sincronizar BD
npm run db:sync
# Esperado: "All migrations have been applied"

# 3. Validación completa
npm run db:check:pre-deploy
# Esperado: ✅ TODOS LOS CHECKS PASARON

# 4. Push a GitHub
git push origin main

# 5. Railway auto-deploy (3-5 minutos)

# 6. Verificar en prod
curl https://tu-backend.up.railway.app/api/health
# Esperado: { "status": "ok" }
```

---

## Archivos Creados / Modificados

### 1. **DATABASE_STRATEGY.md** (Esta Carpeta)
**Qué es:** Guía completa y detallada de la estrategia de BD
**Cuándo leer:**
- Si tienes dudas sobre cómo funciona Prisma
- Entender conceptos de migraciones
- Troubleshooting de problemas
- Entender el flujo DEV → PROD

### 2. **DEPLOYMENT_CHECKLIST.md** (Esta Carpeta)
**Qué es:** Checklist visual paso-a-paso para deployment
**Cuándo usar:**
- DÍA DEL DEPLOYMENT
- Verificar cada fase
- No olvidar nada
- Printeable para tracking

### 3. **QUICK_REFERENCE.md** (Esta Carpeta)
**Qué es:** Referencia rápida de comandos Prisma
**Cuándo consultar:**
- "¿Cuál es el comando para...?"
- Operaciones diarias
- Copy-paste de scripts

### 4. **scripts/pre-deploy-db-check.sh**
**Qué es:** Script bash que valida TODO antes de deployment
**Uso:**
```bash
bash scripts/pre-deploy-db-check.sh
# ✅ Si pasa: listo para deploy
# ❌ Si falla: revisar errores y arreglar
```

### 5. **package.json** (Actualizado)
**Cambios:**
- Agregados scripts: `db:migrate:dev`, `db:migrate:status`, `db:reset`, etc.
- Agregado: `engines: { "node": ">=20.0.0" }`
- Agregado: `db:check:pre-deploy`

**Scripts útiles nuevos:**
```bash
npm run db:sync              # Validar TODO
npm run db:check:pre-deploy  # Checklist completo
npm run db:migrate:status    # Ver estado
npm run db:reset             # Resetear local (DEV solo)
npm run db:seed              # Ejecutar seeders
```

### 6. **.env.example** (Mejorado)
**Cambios:**
- Documentación detallada de cada variable
- Explicación de valores posibles
- Cuándo usar cada configuración
- Referencias a Railway, Supabase, etc.

---

## Comandos Principales (Copy-Paste)

```bash
# DESARROLLO
npx prisma migrate dev --name "mi_cambio"
# ↓ Crea migración, aplica, genera tipos

# PRE-DEPLOY
npm run db:sync
# ↓ Valida tipos + estado de migraciones

npm run db:check:pre-deploy
# ↓ Script completo de validación

# VER ESTADO
npx prisma migrate status
# ↓ Muestra migraciones aplicadas vs pendientes

# VER DATOS
npx prisma studio
# ↓ UI visual en http://localhost:5555

# DEPLOY (Automático en Railway)
# npm start ejecuta: prisma migrate deploy && node dist/src/server.js

# RESETEAR LOCAL (⚠️ SOLO DEV)
npx prisma migrate reset
# ↓ Borra todo + aplica migraciones + seeders
```

---

## Matriz de Decisión

### ¿Cuándo usar cada comando?

| Situación | Comando | Razón |
|-----------|---------|-------|
| Cambié schema.prisma | `prisma migrate dev --name "..."` | Genera + aplica migración |
| Voy a deployar | `npm run db:check:pre-deploy` | Validar TODO antes |
| Quiero ver datos | `prisma studio` | Interfaz visual |
| BD local rota | `prisma migrate reset` | Resetear y empezar |
| Migración faltante en local | `prisma migrate deploy` | Aplicar migraciones pendientes |
| Quiero compilar | `npm run build` | Genera tipos + compila TS |
| Pre-deployment final | `npm run db:sync` | Validar tipos + migraciones |
| Ver estado migraciones | `prisma migrate status` | Diagnóstico |

---

## Buenas Prácticas Resumidas

### ✅ HAZLO

```bash
# 1. Cambios en schema.prisma
✅ Editar schema.prisma
✅ Ejecutar: npx prisma migrate dev
✅ Generar automáticamente: migración SQL + tipos TS
✅ Commitmear: schema + migrations juntos

# 2. Pre-deployment
✅ Ejecutar: npm run db:check:pre-deploy
✅ Revisar SQL de migraciones antes de aplicar
✅ Testear en local primero
✅ Validar tipos: npm run build

# 3. Production
✅ Railway ejecuta automáticamente migraciones
✅ Monitorear logs en Railway Dashboard
✅ Verificar migraciones aplicadas: curl /api/health
✅ Cambios = migraciones (nunca SQL manual)
```

### ❌ NO HAGAS

```bash
# ❌ NUNCA
❌ Editar migraciones antiguas
❌ Cambios manuales en BD de prod
❌ npm run build sin verificar schema.prisma
❌ Resetear prod (prisma migrate reset)
❌ Commitear valores de .env reales
❌ Perder el historial de migraciones
❌ Aplicar SQL manual que no esté en migraciones
```

---

## Timeline de Deployment

```
DÍA 1: Preparación
  09:00 - Revisar DATABASE_STRATEGY.md
  10:00 - Verificar schema.prisma estado actual
  11:00 - Ejecutar: npm run db:check:pre-deploy
  12:00 - Si OK: push a main

DÍA 1: Deployment
  14:00 - Railway auto-deploy (3-5 minutos)
  14:15 - Verificar logs en Railway Dashboard
  14:30 - Test: curl /api/health
  14:45 - Verificar datos seedeados
  15:00 - Ejecutar: npm run db:seed (si es primera vez)
  15:30 - Test E2E (login, crear contrato, etc)
  16:00 - DEPLOYMENT COMPLETADO ✅

DÍA 2-7: Monitoreo
  09:00 - Revisar logs diarios (buscar errores)
  12:00 - Test manual aleatorio
  18:00 - Renovar contraseña admin (IMPORTANTE)
```

---

## Estructura de Carpetas Relevante

```
backend/
├── prisma/
│   ├── schema.prisma           ← SOURCE OF TRUTH
│   ├── seed.ts                 ← Datos iniciales
│   ├── seed-usuarios.ts        ← Ref para usuarios
│   ├── seed-estados.ts         ← Ref para catálogos
│   └── migrations/
│       ├── 20250908.../        ← Historia de cambios
│       ├── 20260211.../
│       ├── 20260214.../
│       └── migration_lock.toml  ← Lock PostgreSQL
│
├── DATABASE_STRATEGY.md         ← LEER: Estrategia completa
├── DEPLOYMENT_CHECKLIST.md      ← LEER: Antes de deploy
├── QUICK_REFERENCE.md           ← LEER: Comandos rápidos
│
├── scripts/
│   └── pre-deploy-db-check.sh   ← Ejecutar antes de deploy
│
├── .env.example                 ← LEER: Variables documentadas
├── .env                         ← NO COMMITEAR
│
└── package.json                 ← Scripts de BD
    db:sync
    db:check:pre-deploy
    db:migrate:status
    etc...
```

---

## Troubleshooting Rápido

```bash
# ❌ "Migration drift detected"
✅ Solución: npx prisma migrate deploy

# ❌ "Type 'X' does not have property 'Y'"
✅ Solución: npx prisma generate && npm run build

# ❌ "Cannot find column"
✅ Solución: npx prisma migrate status (ver qué falta)

# ❌ "Connection refused"
✅ Solución: Verificar DATABASE_URL en .env

# ❌ "Unique constraint violation" en seed
✅ Solución: Ejecutar nuevamente (seed usa upsert)

# ❌ "All migrations failed"
✅ Solución: Ver logs de Railway, verificar SQL es válido
```

---

## Próximos Pasos

### Inmediatos (Hoy)

1. **Leer:**
   - [ ] DATABASE_STRATEGY.md (secciones 1-3)
   - [ ] DEPLOYMENT_CHECKLIST.md (sección 1-2)

2. **Ejecutar Local:**
   ```bash
   npm run db:sync
   npm run db:migrate:status
   npx prisma studio
   ```

3. **Verificar:**
   - [ ] Schema.prisma está en estado correcto
   - [ ] Migraciones cuentan: 4 (20250908, 20250908, 20260211, 20260214)
   - [ ] Datos seedeados existen

### Pre-Deployment (24h antes)

1. **Completar Checklist:**
   - [ ] DEPLOYMENT_CHECKLIST.md todas las secciones

2. **Ejecutar Validación:**
   ```bash
   npm run db:check:pre-deploy
   ```

3. **Test Local:**
   ```bash
   npm run dev
   curl http://localhost:4000/api/health
   ```

### Deployment (Día D)

1. **Seguir:** DEPLOYMENT_CHECKLIST.md paso-a-paso
2. **Ejecutar:** Script pre-deploy
3. **Push:** Git a main
4. **Monitorear:** Railway logs

---

## Recursos y Referencias

| Recurso | Ubicación | Cuándo |
|---------|-----------|--------|
| Estrategia Completa | DATABASE_STRATEGY.md | Dudas conceptuales |
| Checklist Paso-Paso | DEPLOYMENT_CHECKLIST.md | Día de deployment |
| Comandos Rápidos | QUICK_REFERENCE.md | Operaciones diarias |
| Script Validación | scripts/pre-deploy-db-check.sh | Pre-deployment |
| Variables de Env | .env.example | Setup inicial |
| Prisma Docs | https://prisma.io/docs | Referencia oficial |

---

## Conclusión

**Con esta estrategia:**

```
✅ schema.prisma es tu "fuente única de verdad"
✅ Migraciones son versionadas y auditables
✅ DEV local puedes resetear sin consecuencias
✅ PROD nunca pierde datos (migraciones incrementales)
✅ Cambios son trazables en Git
✅ Deployment es predecible y seguro
✅ Rollback es posible (crear migración inversa)
```

**Resultado:**
- 🚀 Deployments confiables
- 📊 BD siempre sincronizada
- 🔒 Datos seguros
- 📈 Escalable a múltiples ambientes

---

**Comenzar ahora:**
```bash
cd backend
npm run db:sync
# ✅ Si pasa: BD está OK
# ❌ Si falla: revisar mensaje de error
```

**¿Preguntas?**
- Revisar DATABASE_STRATEGY.md sección correspondiente
- Ejecutar: `npm run db:check:pre-deploy` para diagnóstico
- Ver logs: `npx prisma migrate status --verbose`

