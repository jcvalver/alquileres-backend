# Resolución de Migration Drift — Guía Práctica

**Fecha de ejecución:** Noviembre 2026  
**Contexto:** Primer deployment a producción. La DB de desarrollo tenía drift severo entre las migraciones SQL y el `schema.prisma` real.

---

## El Problema

Las 4 migraciones existentes en `prisma/migrations/` **no reflejaban el schema real** de la base de datos. Tablas como `roles`, `propietarios`, `estados_contrato`, `estados_departamento`, `tipos_pago` habían sido creadas directamente via SQL o `prisma db push` sin pasar por `prisma migrate dev`.

Si se hubiera ejecutado `prisma migrate deploy` en producción con esas migraciones, el schema resultante habría sido completamente diferente al que el código esperaba. El app habría fallado al iniciar.

### Diferencias detectadas (resumen del drift)

| Elemento | Migraciones decían | Schema.prisma real |
|---|---|---|
| `usuarios.rol` | ENUM `Role` | `rol_id BIGINT` FK a tabla `roles` |
| `contratos.estado` | `VARCHAR(20)` | Eliminado, reemplazado por `estado_id INT` |
| `departamentos.usuario_id` | `BIGINT` FK | Eliminado, reemplazado por `propietario_id` |
| `inquilinos.propietario_id` | FK a `usuarios` | FK a tabla `propietarios` |
| Tablas faltantes | — | `roles`, `propietarios`, `tipos_pago`, `estados_contrato`, `estados_departamento` |

---

## Estrategia Elegida: Baseline Consolidation

> Aplica cuando: primer deploy a prod + datos dev sin importancia + `schema.prisma` es el source of truth.

**Concepto:** Eliminar todas las migraciones rotas y generar una única migración limpia que crea el schema completo desde cero, usando `prisma migrate diff --from-empty`.

**Ventaja clave:** `prisma migrate diff --from-empty` es una operación **100% local y de solo lectura** — no necesita ninguna base de datos, ni temporal. Compara un schema virtual vacío contra `schema.prisma` y genera el SQL exacto para crear todo desde cero.

---

## Pasos Ejecutados

### Paso 0 — Verificar y preparar

Antes de cualquier cambio, commitear el estado actual para tener un punto de retorno:

```bash
git status --short
git add -A
git commit -m "chore: estado previo al migration reset"
```

---

### Paso 1 — Corregir seed.ts para ser auto-contenido

**Problema detectado:** `seed.ts` llamaba `estados_departamento.findFirst()` y `estados_contrato.findFirst()` sin haberlos creado. Si se ejecutaba en DB vacía, fallaba.

**Solución:** Agregar todos los catálogos dentro del mismo `seed.ts` antes de usarlos:

```typescript
// seed.ts — orden correcto:
// 1. roles
// 2. usuarios (admin)
// 3. CATÁLOGOS: estados_pago, estados_departamento, estados_contrato, tipos_pago
// 4. propietarios
// 5. inquilinos, departamentos, contratos, pagos (usan los catálogos)
```

También se agregó el campo `prisma.seed` en `package.json` para que `prisma migrate reset` ejecute el seed automáticamente:

```json
// package.json
"prisma": {
  "seed": "ts-node prisma/seed.ts"
}
```

Y se actualizaron los scripts de reset para usar `--force` (evita el prompt interactivo en CI/scripts):

```json
"db:reset": "prisma migrate reset --force --skip-seed",
"db:reset:seed": "prisma migrate reset --force"
```

---

### Paso 2 — Eliminar las migraciones rotas

```powershell
Remove-Item -Recurse -Force `
  "prisma\migrations\20250908011352_add_inquilinos", `
  "prisma\migrations\20250908013427_add_apellido_inquilinos", `
  "prisma\migrations\20260211000000_add_inquilino_user_and_roles", `
  "prisma\migrations\20260214000000_add_inquilinos_propietario_id"
```

Solo queda `migration_lock.toml` en la carpeta de migraciones.

---

### Paso 3 — Generar la migración baseline

Crear la carpeta de la nueva migración con timestamp actual:

```powershell
$migName = "YYYYMMDDHHMMSS_v1_initial_schema"   # usar timestamp real
New-Item -ItemType Directory -Path "prisma\migrations\$migName"
```

Generar el SQL completo desde `schema.prisma` sin DB temporal:

```powershell
npx prisma migrate diff `
  --from-empty `
  --to-schema-datamodel prisma/schema.prisma `
  --script | Set-Content -Path "prisma\migrations\$migName\migration.sql" -Encoding ascii
```

> **IMPORTANTE:** Usar `-Encoding ascii` (o `utf8NoBOM`). PowerShell con `-Encoding utf8` agrega un BOM (Byte Order Mark `\uFEFF`) que PostgreSQL rechaza con error `42601: error de sintaxis en o cerca de «»`.

---

### Paso 4 — Verificar el SQL generado

Antes de aplicar, confirmar que el SQL contiene todo lo esperado:

```powershell
# Verificar tablas (deben ser 11)
Select-String -Path "prisma\migrations\$migName\migration.sql" -Pattern "^CREATE TABLE"

# Verificar índices
Select-String -Path "prisma\migrations\$migName\migration.sql" -Pattern "CREATE.*INDEX"

# Verificar foreign keys
Select-String -Path "prisma\migrations\$migName\migration.sql" -Pattern "ADD CONSTRAINT"

# Verificar sequences (BIGSERIAL/SERIAL — implícitas, no necesitan CREATE SEQUENCE)
Select-String -Path "prisma\migrations\$migName\migration.sql" -Pattern "BIGSERIAL|SERIAL"
```

**Resultado esperado para este proyecto:**
- 11 tablas: `contratos`, `departamentos`, `estados_contrato`, `estados_departamento`, `estados_pago`, `inquilinos`, `pagos`, `propietarios`, `roles`, `tipos_pago`, `usuarios`
- 31 índices (incluyendo únicos)
- 19 foreign keys
- 11 columnas BIGSERIAL/SERIAL (sequences implícitas)

---

### Paso 5 — Resetear la DB de desarrollo

```bash
npx prisma migrate reset --force
```

Esto ejecuta en orden:
1. `DROP SCHEMA dev CASCADE` — elimina todo el schema con sus datos
2. `CREATE SCHEMA dev` — recrea el schema vacío
3. Aplica `migration.sql` — crea las 11 tablas con índices y FKs
4. Ejecuta `seed.ts` — inserta catálogos + admin + datos de prueba

**Output esperado:**
```
Applying migration `20261129000000_v1_initial_schema`
Database reset successful
Running seed command `ts-node prisma/seed.ts` ...
✅ Seed completado
```

---

### Paso 6 — Verificar estado final

```bash
npx prisma migrate status
# Esperado: "Database schema is up to date!"
```

---

### Paso 7 — Limpiar y commitear

Eliminar `seed-usuarios.ts` si existe (versión obsoleta de seed.ts):

```bash
git add prisma/migrations/ package.json prisma/seed.ts
git rm prisma/seed-usuarios.ts   # si existe
git commit -m "chore: consolidate migrations - v1 baseline for first prod deploy"
```

---

## Consideración: `?schema=dev` vs producción

El `.env` de desarrollo tiene:
```
DATABASE_URL="postgresql://...@localhost:5432/alquileres?schema=dev"
```

El `?schema=dev` hace que Prisma use el schema PostgreSQL `dev` (tablas en `dev.usuarios`, etc.). En producción (Railway), la URL no tiene ese parámetro → las tablas van al schema `public`.

**El SQL de las migraciones es compatible con ambos** porque Prisma no hardcodea el nombre del schema en el SQL — usa el `search_path` de la conexión. No se requiere ningún cambio en el código para producción.

---

## Por qué no usar otras alternativas

| Alternativa | Por qué se descartó |
|---|---|
| `prisma db push` en prod | No genera historial de migraciones. Futuras migraciones quedarían sin baseline. |
| `prisma migrate resolve --applied` | Marcaría migraciones rotas como aplicadas. Funciona pero deja historial sucio. |
| Crear DB temporal + `prisma migrate dev` | Requiere `psql` en PATH o acceso directo a PostgreSQL. Más pasos, mismo resultado. |
| Editar migraciones existentes | Prisma detecta cambios en migraciones ya aplicadas y bloquea futuros `migrate deploy`. |

---

## Cuándo usar esta estrategia nuevamente

✅ Usar **Baseline Consolidation** cuando:
- Es el primer deploy a producción
- Los datos de dev no son importantes (pueden re-seedearse)
- El drift es grande (muchas tablas/columnas faltantes en migraciones)
- Se quiere un historial limpio desde cero

⛔ **No usar** cuando:
- Ya hay datos en producción (se perderían)
- El drift es pequeño (una o dos columnas) → mejor crear una migración delta
- Hay un staging con datos que importan

En esos casos, la alternativa es `prisma migrate diff --from-migrations --to-schema-datamodel` para generar solo el delta faltante.

---

## Archivos clave resultantes

```
prisma/
├── migrations/
│   ├── migration_lock.toml
│   └── 20261129000000_v1_initial_schema/
│       └── migration.sql          ← LA única migración, crea todo desde cero
├── schema.prisma                  ← Source of truth
├── seed.ts                        ← Seed completo y auto-contenido
└── seed-estados.ts                ← Utilidad: solo catálogos (uso manual en prod)

scripts/
└── reset-migrations-dev.ps1      ← Script automatizado para repetir este proceso
```
