# 🎨 DIAGRAMA VISUAL: ESTRATEGIA DE BASE DE DATOS

## 1. LA PIRÁMIDE DE VERDAD

```
        ┌──────────────────────────────┐
        │  👑 SOURCE OF TRUTH           │
        │  schema.prisma               │
        │  (Define estructura)          │
        └────────────┬─────────────────┘
                     │
                     │ Cambios en schema
                     ▼
        ┌──────────────────────────────┐
        │  📝 MIGRACIONES              │
        │  prisma/migrations/          │
        │  (Historia de cambios)        │
        └────────────┬─────────────────┘
                     │
                     │ Ejecutar
                     ▼
        ┌──────────────────────────────┐
        │  🗄️  BASE DE DATOS           │
        │  PostgreSQL                  │
        │  (Estado actual)              │
        └──────────────────────────────┘

PRINCIPIO: Solo uno de estos 3 es verdadero
Si no coinciden → DRIFT
```

---

## 2. CICLO DE VIDA DE UN CAMBIO

```
┌─────────────────────────────────────────────────────────────┐
│                     CICLO DE UN CAMBIO                      │
└─────────────────────────────────────────────────────────────┘

PASO 1: CAMBIAR SCHEMA
┌───────────────────────────────┐
│ schema.prisma                 │
│ ANTES: (sin email)            │
│   model usuarios {            │
│     id   BigInt               │
│     nombre String             │
│   }                           │
│                               │
│ DESPUÉS: (con email) ✏️       │
│   model usuarios {            │
│     id   BigInt               │
│     nombre String             │
│     email String @unique ✨   │
│   }                           │
└───────────────────────────────┘
              │
              ▼
PASO 2: GENERAR MIGRACIÓN
┌───────────────────────────────┐
│ $ npx prisma migrate dev      │
│     --name "add_email"        │
│                               │
│ ↓                             │
│ Crea automáticamente:         │
│ prisma/migrations/            │
│   20260303123456_add_email/   │
│   migration.sql:              │
│   ─────────────────────       │
│   ALTER TABLE "usuarios"      │
│   ADD COLUMN "email"          │
│   VARCHAR(150) UNIQUE;        │
│                               │
│ ✅ Aplicado a BD local        │
│ ✅ Tipos TS regenerados       │
└───────────────────────────────┘
              │
              ▼
PASO 3: TESTEAR
┌───────────────────────────────┐
│ $ npm run dev                 │
│                               │
│ Probar API con cambios:       │
│ ✓ POST /api/users             │
│ ✓ GET /api/users              │
│ ✓ UPDATE usuario con email    │
│                               │
│ Si funciona → continuar       │
│ Si no funciona → arreglar     │
└───────────────────────────────┘
              │
              ▼
PASO 4: COMMITMEAR
┌───────────────────────────────┐
│ $ git add prisma/             │
│ $ git commit -m               │
│   "feat: add_email_usuarios"  │
│ $ git push                    │
│                               │
│ Commiteados:                  │
│ ✓ schema.prisma (cambio)      │
│ ✓ migrations/ (migración.sql) │
│ ✓ package-lock.json           │
└───────────────────────────────┘
              │
              ▼
PASO 5: GITHUB MERGE
┌───────────────────────────────┐
│ GitHub Pull Request           │
│                               │
│ Revisor verifica:             │
│ ✓ schema.prisma cambio claro  │
│ ✓ migration.sql válido        │
│ ✓ Sin operaciones destructivas│
│                               │
│ Merge a main                  │
└───────────────────────────────┘
              │
              ▼
PASO 6: RAILWAY AUTO-DEPLOY
┌───────────────────────────────┐
│ Railway detecta push a main    │
│                               │
│ Automáticamente ejecuta:      │
│ 1. npm install                │
│ 2. npm run build              │
│ 3. npm start                  │
│    ├─ prisma migrate deploy   │
│    │  (aplica migraciones)    │
│    └─ node dist/src/server.js │
│       (inicia servidor)       │
│                               │
│ ✅ Migración aplicada a prod  │
│ ✅ Servidor OK                │
└───────────────────────────────┘
              │
              ▼
PASO 7: VERIFICAR
┌───────────────────────────────┐
│ $ curl /api/health            │
│ → { "status": "ok" }          │
│                               │
│ Railway Logs:                 │
│ ✓ "Applying migration 1/1"    │
│ ✓ "Server running on port"    │
│ ✓ "Database connected"        │
│                               │
│ ✅ DEPLOYMENT EXITOSO         │
└───────────────────────────────┘
```

---

## 3. DIFERENCIA: DEV vs PROD

```
                  DEV (Local)               PROD (Railway)
                  ───────────               ──────────────

BD Data      →    Temporal                  Permanente ⚠️
             ✓ Puede borrarse              ✗ Nunca borrar
             
Resetear     →    Permitido                 Prohibido ❌
             $ prisma migrate reset         ← NUNCA en prod
             (borra todo)
             
Migraciones  →    Cambian frecuente         Aplicadas solo
             Crear/probar nuevas          Incrementalmente
             
Estado       →    Puede estar "dirty"       Siempre limpio
             Diferencias con schema        Schema ✓ BD ✓
             
Cambios      →    Editar schema.prisma     Solo migraciones
             generar migraciones          Nunca manual SQL
             
Seeders      →    Ejecutar cuando           Una sola vez
             queremos datos test          (primera vez)
             
Backup       →    No necesario              Automático en
             Puedo recriar todo            Railway
```

---

## 4. FLUJO COMPLETO: DEV → STAGING → PROD

```
┌──────────────┐
│  LOCAL (DEV) │
└────────┬─────┘
         │
         │ git checkout -b feature/x
         │ Editar schema.prisma
         │ npx prisma migrate dev
         │ npm run dev (test)
         │
         ▼
    ┌─────────────────┐
    │ schema.prisma ✓ │  Source of Truth
    │ migrations/ ✓   │  Generadas automáticamente
    │ tipos TS ✓      │  Regenerados automáticamente
    │ BD local ✓      │  Sincronizada
    └────────┬────────┘
             │
             │ git add prisma/
             │ git commit
             │ git push origin feature/x
             │
             ▼
    ┌──────────────────────────────┐
    │        GITHUB (Source)       │
    │                              │
    │ Pull Request:                │
    │ ├─ schema.prisma cambios     │
    │ ├─ migrations/* SQL nuevo    │
    │ └─ Revisor: ✓ Aprobado      │
    │                              │
    │ Merge → main                 │
    └────────┬─────────────────────┘
             │
             │ Push a main detectado
             │ Railway CI/CD inicia
             │
             ▼
    ┌──────────────────────────────┐
    │   RAILWAY (Production)       │
    │                              │
    │ 1. npm install               │
    │ 2. npm run build             │
    │    ├─ prisma generate        │
    │    └─ tsc (TypeScript)       │
    │ 3. npm start                 │
    │    ├─ prisma migrate deploy  │
    │    │  (¡AQUÍ la magia!)      │
    │    └─ node dist/src/server.js│
    │                              │
    │ ✅ BD ACTUALIZADA            │
    │ ✅ Servidor RUNNING          │
    └────────┬─────────────────────┘
             │
             │ curl /api/health
             │ → { "status": "ok" }
             │
             ▼
         ✅ DONE
```

---

## 5. ESTADO DE MIGRACIONES: Los 3 Escenarios

```
ESCENARIO A: TODO SINCRONIZADO ✅

┌─────────────────────────────────────────┐
│ schema.prisma                           │
│ ├─ usuarios (id, nombre, email)         │
│ └─ departamentos (id, nombre)           │
└──────────────────┬──────────────────────┘
                   │
    ✅ COINCIDE CON
                   │
┌──────────────────▼──────────────────────┐
│ migrations/ (historial aplicado)        │
│ ├─ 20250908_add_inquilinos              │
│ ├─ 20260211_add_email_usuarios          │
│ └─ 20260303_add_departamentos           │
└──────────────────┬──────────────────────┘
                   │
    ✅ REFLEJA EN
                   │
┌──────────────────▼──────────────────────┐
│ BD PostgreSQL                           │
│ ├─ TABLE usuarios (id, nombre, email)   │
│ └─ TABLE departamentos (id, nombre)     │
└─────────────────────────────────────────┘

$ npx prisma migrate status
→ "All migrations have been applied" ✅
```

```
ESCENARIO B: SCHEMA ADELANTADO (Migration Drift) ⚠️

┌─────────────────────────────────────────┐
│ schema.prisma                           │
│ ├─ usuarios (id, nombre, email)         │
│ ├─ departamentos (id, nombre)           │
│ └─ pagos (id, monto) ← NUEVO            │
└──────────────────▲──────────────────────┘
                   │
         ❌ NO COINCIDE
                   │
┌──────────────────┴──────────────────────┐
│ migrations/ (sin migración para pagos) │
│ ├─ 20250908_add_inquilinos              │
│ ├─ 20260211_add_email_usuarios          │
│ └─ 20260303_add_departamentos           │
└──────────────────┬──────────────────────┘
                   │
     ❌ NO REFLEJA EN
                   │
┌──────────────────▼──────────────────────┐
│ BD PostgreSQL                           │
│ ├─ TABLE usuarios                       │
│ ├─ TABLE departamentos                  │
│ └─ (SIN tabla pagos)                    │
└─────────────────────────────────────────┘

$ npx prisma migrate status
→ "Migration drift detected" ❌

SOLUCIÓN:
$ npx prisma migrate dev --name "add_pagos"
→ Genera migration.sql automáticamente
```

```
ESCENARIO C: BD ADELANTADA (Manual SQL) 🚨

┌─────────────────────────────────────────┐
│ schema.prisma                           │
│ ├─ usuarios (id, nombre)                │
│ └─ departamentos (id, nombre)           │
└──────────────────┬──────────────────────┘
                   │
     ❌ NO COINCIDE
                   │
┌──────────────────┴──────────────────────┐
│ migrations/                             │
│ ├─ 20250908_add_inquilinos              │
│ └─ 20260211_add_email_usuarios          │
└──────────────────┬──────────────────────┘
                   │
     ❌ NO REFLEJA EN
                   │
┌──────────────────▼──────────────────────┐
│ BD PostgreSQL                           │
│ ├─ TABLE usuarios (id, nombre, email)   │
│ │   ↑ EXTRA: email fue agregada manual  │
│ └─ TABLE departamentos                  │
└─────────────────────────────────────────┘

CAUSA: Cambios SQL manuales en BD
PROBLEMA: Prisma no sabe de cambios
SOLUCIÓN: ❌ NUNCA hacer SQL manual
          ✅ Siempre via schema.prisma + migrate dev
```

---

## 6. CHECKLIST PRE-DEPLOYMENT (Visual)

```
DÍA DEPLOYMENT: Checklist Rápido
═══════════════════════════════════════════════════════

┌─────────────────────────────┐
│  LOCAL SETUP                │
├─────────────────────────────┤
│ ☐ git status (limpio)       │
│ ☐ npm run build (OK)        │
│ ☐ npm run db:sync (OK)      │
│ ☐ npm run db:check:pre-...  │
│   (todo verde ✅)            │
└─────────────────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  GITHUB                     │
├─────────────────────────────┤
│ ☐ PR creado                 │
│ ☐ Cambios revieweados       │
│ ☐ Merged a main             │
└─────────────────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  RAILWAY DEPLOY             │
├─────────────────────────────┤
│ ☐ Auto-deploy iniciado      │
│ ☐ Build en progreso         │
│ ☐ Ver logs (sin errores)    │
│ ☐ Servidor running          │
└─────────────────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  VALIDACIÓN POST-DEPLOY    │
├─────────────────────────────┤
│ ☐ curl /api/health → OK    │
│ ☐ Datos seedeados existen  │
│ ☐ Login funciona            │
│ ☐ CRUD básico OK            │
└─────────────────────────────┘
          │
          ▼
        ✅ DONE
```

---

## 7. COMANDOS EN UN VISTAZO

```
TAREAS              COMANDO                  QUÉ HACE
══════════════════════════════════════════════════════════════

CAMBIAR BD          npx prisma migrate      Genera migración
                    dev --name "x"          Aplica a local

VER ESTADO          npx prisma migrate      ¿Qué falta?
                    status

RESETEAR LOCAL      npx prisma migrate      Borra todo
                    reset                   Aplica migraciones
                                            Corre seeders

VER DATOS           npx prisma studio       UI visual

GENERAR TIPOS       npx prisma generate     Tipos TypeScript

COMPILAR TS         npm run build           ¿Tipos OK?

VALIDAR PRE-DEP     npm run                 Checklist
                    db:check:pre-deploy     completo

EJECUTAR SEEDERS    npm run db:seed         Datos iniciales

SINCRONIZAR         npm run db:sync         Todo junto
```

---

## 8. LA RUTA DE UN DATO: Insomio a Producción

```
Usuario digita:  EMAIL = "juan@example.com"
                        │
                        ▼
API recibe:      POST /api/users
                 { nombre: "Juan", email: "juan@..." }
                        │
                        ▼
Validación:      Zod valida schema
                 ✓ Email válido
                 ✓ Formato correcto
                        │
                        ▼
Guardar en BD:   prisma.usuarios.create({...})
                 ↓
                 SQL generado por Prisma:
                 INSERT INTO "usuarios" ("nombre", "email")
                 VALUES ('Juan', 'juan@...')
                        │
                        ▼
BD Ejecuta:      
                 ✓ Tabla "usuarios" existe ← Migración
                 ✓ Columna "email" existe ← Migración
                 ✓ Constraint @unique checks ← Migración
                 ✓ Dato insertado
                        │
                        ▼
Respuesta:       { id: 1, nombre: "Juan", email: "juan@..." }
                 (JSON con BigInt → String)
                        │
                        ▼
Frontend muestra: ✓ Usuario creado en Dashboard

TODO ESTO FUNCIONA PORQUE:
✅ schema.prisma define estructura
✅ Migraciones crearon tablas/columnas
✅ Tipos TypeScript validaron datos
✅ Prisma Client generó SQL correcto
```

---

## 9. RECUPERACIÓN DE ERRORES

```
ERROR: "Migration drift detected"
├─ CAUSA: schema.prisma ≠ BD
├─ VER: npx prisma migrate status --verbose
└─ FIX: npx prisma migrate deploy

ERROR: "Type 'X' does not have property 'Y'"
├─ CAUSA: Tipos no regenerados
├─ VER: npm run build
└─ FIX: npx prisma generate && npm run build

ERROR: "Connection refused"
├─ CAUSA: DATABASE_URL inválida
├─ VER: echo $DATABASE_URL
└─ FIX: Actualizar en Railway variables

ERROR: "Cannot find column"
├─ CAUSA: Migración no aplicada
├─ VER: npx prisma migrate status
└─ FIX: npx prisma migrate deploy

ERROR: "Unique constraint violation"
├─ CAUSA: Email/DNI duplicado
├─ VER: Revisar datos en prisma studio
└─ FIX: Cambiar email/DNI a valor único
```

---

## 10. RESUMEN EN 10 PUNTOS

```
1. schema.prisma es tu "fuente de verdad"
   ↓
2. Cambios = editar schema.prisma
   ↓
3. Migraciones = generadas automáticamente
   ↓
4. "npx prisma migrate dev" = crear + aplicar
   ↓
5. Migraciones se commitmean con schema
   ↓
6. En LOCAL: puedes resetear (migrate reset)
   ↓
7. En PROD: solo apply (migrate deploy)
   ↓
8. Railway ejecuta "prisma migrate deploy"
      automáticamente en "npm start"
   ↓
9. BD siempre sincronizada
   ↓
10. ✅ Datos seguros, cambios tracables
```

