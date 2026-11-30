# Workflow: Cómo Realizar Cambios en la Base de Datos

> Desde la resolución del migration drift (Nov 2026), este es el único flujo
> válido para modificar la base de datos. Seguirlo evita repetir el problema.

---

## Regla de Oro

**`schema.prisma` es el único punto de entrada para cualquier cambio en BD.**
Nunca se modifica la base de datos directamente ni via `prisma db push`.

```
schema.prisma  →  prisma migrate dev  →  migration.sql  →  DB
```

---

## El Flujo en 4 Pasos

### 1. Modificar `schema.prisma`

Editar el archivo `prisma/schema.prisma` con el cambio deseado:
- Agregar/quitar columna en un model existente
- Crear un model nuevo (tabla nueva)
- Cambiar tipo de dato o constraint
- Agregar/quitar índice o relación

### 2. Generar la migración

```bash
npx prisma migrate dev --name "descripcion_del_cambio"
```

Esto hace tres cosas automáticamente:
- Genera `prisma/migrations/[timestamp]_descripcion/migration.sql`
- Aplica el SQL a la DB de desarrollo
- Regenera los tipos TypeScript de Prisma Client (`node_modules/@prisma/client`)

**Convención para el nombre:**
```
add_[columna]_to_[tabla]          # agregar columna
remove_[columna]_from_[tabla]     # quitar columna
add_tabla_[nombre]                # tabla nueva
alter_[tabla]_[descripcion]       # cambio complejo
```

### 3. Revisar el SQL generado

Siempre leer el SQL antes de commitear:

```bash
# Ver el archivo de la última migración generada
cat prisma/migrations/$(ls prisma/migrations | sort | tail -1)/migration.sql
```

Verificar que:
- El SQL hace exactamente lo que se quería
- No hay operaciones destructivas inesperadas (`DROP TABLE`, `DROP COLUMN`)
- Si hay `DROP`, asegurarse de que sea intencional

### 4. Commitear schema + migración juntos

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat: descripcion del cambio en BD"
```

> Siempre commitear `schema.prisma` y la carpeta de migraciones **en el mismo commit**.
> Un commit con solo uno de los dos indica que algo está incompleto.

---

## Ejemplos Prácticos

### Agregar una columna opcional

```prisma
// schema.prisma — antes
model departamentos {
  id      BigInt  @id @default(autoincrement())
  nombre  String
}

// schema.prisma — después
model departamentos {
  id      BigInt   @id @default(autoincrement())
  nombre  String
  notas   String?  // ← nueva columna nullable
}
```

```bash
npx prisma migrate dev --name "add_notas_to_departamentos"
# SQL generado:
# ALTER TABLE "departamentos" ADD COLUMN "notas" TEXT;

git add prisma/
git commit -m "feat: add notas column to departamentos"
```

### Crear una tabla nueva

```prisma
// schema.prisma — agregar model completo
model notificaciones {
  id          BigInt   @id @default(autoincrement())
  usuario_id  BigInt
  mensaje     String
  leida       Boolean  @default(false)
  creado_en   DateTime @default(now())
  usuarios    usuarios @relation(fields: [usuario_id], references: [id])
}

// También agregar la relación inversa en model usuarios:
// notificaciones  notificaciones[]
```

```bash
npx prisma migrate dev --name "add_tabla_notificaciones"
# SQL generado:
# CREATE TABLE "notificaciones" (...)
# ALTER TABLE "notificaciones" ADD CONSTRAINT ...

git add prisma/
git commit -m "feat: add notificaciones table"
```

### Solo revisar el SQL sin aplicarlo todavía

Útil cuando se quiere revisar antes de aplicar:

```bash
npx prisma migrate dev --name "descripcion" --create-only
# Crea el archivo migration.sql pero NO lo aplica a la DB
# Revisar, editar si hace falta, luego:
npx prisma migrate dev
# Aplica la migración ya creada
```

---

## Comandos de Referencia Rápida

| Comando | Cuándo usarlo |
|---|---|
| `npx prisma migrate dev --name "X"` | Después de editar schema.prisma en desarrollo |
| `npx prisma migrate status` | Verificar si hay drift entre schema y DB |
| `npx prisma validate` | Verificar que schema.prisma no tiene errores de sintaxis |
| `npx prisma generate` | Regenerar solo los tipos TypeScript sin migrar |
| `npm run db:reset:seed` | Resetear DB dev completo (borra datos + migra + seed) |
| `npm run db:reset` | Resetear DB dev sin ejecutar seed |

---

## Reglas que Nunca Romper

| ❌ Prohibido | ✅ Correcto |
|---|---|
| Alterar tablas directo con SQL en pgAdmin/psql | Modificar `schema.prisma` y ejecutar `migrate dev` |
| `npx prisma db push` | `npx prisma migrate dev --name "X"` |
| Editar un `migration.sql` ya commiteado | Crear una nueva migración que corrija el problema |
| Commitear solo `schema.prisma` sin la migración | Siempre commitear ambos en el mismo commit |
| Commitear solo la migración sin `schema.prisma` | Siempre commitear ambos en el mismo commit |
| Crear tablas/columnas manualmente en la DB | Nunca — siempre via schema.prisma |

---

## Comportamiento en Producción (Railway)

**No se toca la DB de producción manualmente.** El proceso es automático:

```bash
# Al hacer deploy, Railway ejecuta el start script:
prisma migrate deploy && node dist/src/server.js
```

`prisma migrate deploy` (a diferencia de `migrate dev`):
- **Solo aplica** las migraciones pendientes que no están en la DB de prod
- **Nunca resetea** ni borra datos
- **Falla de forma segura** si una migración tiene error (no aplica las siguientes)

```
Dev: schema.prisma → migrate dev → migration.sql → commit → push
                                                                ↓
Prod:                                             Railway deploy → migrate deploy → aplica solo las nuevas
```

---

## Señales de Alerta (Migration Drift)

Si ves alguno de estos síntomas, revisar con `npx prisma migrate status`:

- Error al iniciar el server: `column X does not exist` o `table Y does not exist`
- `prisma migrate status` muestra migraciones pendientes que no creaste tú
- `prisma migrate dev` propone cambios que no hiciste en `schema.prisma`
- Error en Prisma Client: `Property 'X' does not exist on type 'Y'`

Si hay drift, seguir la guía [MIGRATION_DRIFT_RESOLUTION.md](./MIGRATION_DRIFT_RESOLUTION.md).
