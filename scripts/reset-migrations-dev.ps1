#!/usr/bin/env pwsh
# =============================================================================
# reset-migrations-dev.ps1
#
# PROPÓSITO: Resolver el migration drift para el primer deployment a producción.
# Genera una única migración limpia que refleja el schema.prisma actual.
#
# CUÁNDO USAR: Una sola vez, antes del primer deploy a prod.
#
# REQUISITOS:
#   - PostgreSQL corriendo en localhost
#   - Variables en .env apuntan a la DB de desarrollo
#   - Git working tree limpio (commit todo antes)
#
# USO:
#   cd backend/alquileres-backend
#   .\scripts\reset-migrations-dev.ps1
# =============================================================================

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " RESET DE MIGRACIONES - Consolidación para Prod (v1 baseline)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# ---------------------------------------------------------------------------
# PASO 0: Verificar pre-condiciones
# ---------------------------------------------------------------------------
Write-Host "[0/5] Verificando pre-condiciones..." -ForegroundColor Blue

# Verificar git limpio
$gitStatus = git status --porcelain 2>&1
if ($gitStatus) {
    Write-Host ""
    Write-Host "ERROR: Hay cambios sin commitear. Commitea o guarda en stash antes de continuar." -ForegroundColor Red
    git status --short
    exit 1
}
Write-Host "  OK  Git working tree limpio" -ForegroundColor Green

# Verificar .env existe
if (-not (Test-Path ".env")) {
    Write-Host "ERROR: Archivo .env no encontrado." -ForegroundColor Red
    exit 1
}
Write-Host "  OK  .env encontrado" -ForegroundColor Green

# Cargar DATABASE_URL desde .env para mostrar info
$envContent = Get-Content ".env" | Where-Object { $_ -match "^DATABASE_URL=" }
if ($envContent) {
    $dbUrl = ($envContent -split "=", 2)[1].Trim('"')
    Write-Host "  DB  $dbUrl" -ForegroundColor Gray
}
Write-Host ""

# ---------------------------------------------------------------------------
# PASO 1: Aviso y confirmación
# ---------------------------------------------------------------------------
Write-Host "[1/5] ADVERTENCIA: Este script eliminará las 4 migraciones existentes" -ForegroundColor Yellow
Write-Host "      y generará una nueva migración limpia desde schema.prisma." -ForegroundColor Yellow
Write-Host "      La base de datos de desarrollo sera reseteada." -ForegroundColor Yellow
Write-Host ""
Write-Host "      Migraciones que se eliminarán:" -ForegroundColor Yellow

$migrations = Get-ChildItem "prisma\migrations" -Directory | Where-Object { $_.Name -ne "_placeholder" }
foreach ($m in $migrations) {
    Write-Host "        - $($m.Name)" -ForegroundColor Gray
}
Write-Host ""

$confirm = Read-Host "¿Continuar? (escribe 'SI' para confirmar)"
if ($confirm -ne "SI") {
    Write-Host "Operación cancelada." -ForegroundColor Yellow
    exit 0
}
Write-Host ""

# ---------------------------------------------------------------------------
# PASO 2: Eliminar migraciones existentes
# ---------------------------------------------------------------------------
Write-Host "[2/5] Eliminando migraciones existentes..." -ForegroundColor Blue

foreach ($m in $migrations) {
    Remove-Item -Recurse -Force $m.FullName
    Write-Host "  Eliminado: $($m.Name)" -ForegroundColor Gray
}
Write-Host "  OK  Migraciones eliminadas" -ForegroundColor Green
Write-Host ""

# ---------------------------------------------------------------------------
# PASO 3: Generar migración limpia en DB temporal vacía
# ---------------------------------------------------------------------------
Write-Host "[3/5] Generando migración baseline desde schema.prisma..." -ForegroundColor Blue
Write-Host "      (Usando DB temporal sin schema=dev para compatibilidad con prod)" -ForegroundColor Gray
Write-Host ""

# Detectar DATABASE_URL base (sin ?schema=dev) para usarla en DB temporal
$baseDbUrl = $dbUrl -replace '\?schema=\w+', ''
$tempDbUrl = $baseDbUrl -replace '/alquileres', '/alquileres_migration_temp'

Write-Host "  Creando DB temporal: alquileres_migration_temp" -ForegroundColor Gray

# Extraer credenciales del URL para crear la DB
# Format: postgresql://user:pass@host:port/db
if ($baseDbUrl -match 'postgresql://([^:]+):([^@]+)@([^:]+):(\d+)/') {
    $pgUser = $matches[1]
    $pgPass = $matches[2]
    $pgHost = $matches[3]
    $pgPort = $matches[4]

    $env:PGPASSWORD = $pgPass
    # Eliminar DB temporal si existe, luego crear
    psql -h $pgHost -p $pgPort -U $pgUser -d postgres -c "DROP DATABASE IF EXISTS alquileres_migration_temp;" 2>$null
    psql -h $pgHost -p $pgPort -U $pgUser -d postgres -c "CREATE DATABASE alquileres_migration_temp;"
    Write-Host "  OK  DB temporal creada" -ForegroundColor Green
} else {
    Write-Host "AVISO: No se pudo parsear DATABASE_URL para crear DB temporal." -ForegroundColor Yellow
    Write-Host "       Debes crear manualmente: CREATE DATABASE alquileres_migration_temp;" -ForegroundColor Yellow
    Write-Host "       Luego ejecuta manualmente:" -ForegroundColor Yellow
    Write-Host "         set DATABASE_URL=`"$tempDbUrl`"" -ForegroundColor White
    Write-Host "         npx prisma migrate dev --name v1_initial_schema" -ForegroundColor White
    Write-Host "       Y restaura DATABASE_URL original en .env" -ForegroundColor Yellow
    exit 1
}

# Usar DB temporal para generar la migración
$originalDbUrl = $dbUrl
$env:DATABASE_URL = $tempDbUrl

Write-Host "  Generando migración limpia..." -ForegroundColor Gray
npx prisma migrate dev --name "v1_initial_schema" --skip-seed

# Restaurar DATABASE_URL original (el .env no se toca, solo la variable de entorno)
$env:DATABASE_URL = $originalDbUrl

Write-Host "  OK  Migración generada" -ForegroundColor Green
Write-Host ""

# Limpiar DB temporal
$env:PGPASSWORD = $pgPass
psql -h $pgHost -p $pgPort -U $pgUser -d postgres -c "DROP DATABASE alquileres_migration_temp;" 2>$null
Write-Host "  OK  DB temporal eliminada" -ForegroundColor Green
Write-Host ""

# ---------------------------------------------------------------------------
# PASO 4: Resetear DB de desarrollo con la nueva migración limpia
# ---------------------------------------------------------------------------
Write-Host "[4/5] Reseteando DB de desarrollo con migración limpia + seed..." -ForegroundColor Blue
Write-Host "      (Esto borra todos los datos de dev y aplica: migración + seed)" -ForegroundColor Gray
Write-Host ""

npx prisma migrate reset --force

Write-Host ""
Write-Host "  OK  DB de desarrollo reseteada con schema limpio y datos seed" -ForegroundColor Green
Write-Host ""

# ---------------------------------------------------------------------------
# PASO 5: Verificación final
# ---------------------------------------------------------------------------
Write-Host "[5/5] Verificación final..." -ForegroundColor Blue

npx prisma migrate status

Write-Host ""
Write-Host "  OK  Validando schema..." -ForegroundColor Gray
npx prisma validate

Write-Host ""

# Mostrar las nuevas migraciones
Write-Host "  Migración generada:" -ForegroundColor Green
Get-ChildItem "prisma\migrations" -Directory | Where-Object { $_.Name -ne "_placeholder" } | ForEach-Object {
    Write-Host "    + $($_.Name)" -ForegroundColor Green
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " COMPLETADO - Pasos siguientes:" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  1. Revisa la nueva migración SQL:" -ForegroundColor White
$newMig = Get-ChildItem "prisma\migrations" -Directory | Where-Object { $_.Name -ne "_placeholder" } | Select-Object -First 1
if ($newMig) {
    Write-Host "     cat prisma\migrations\$($newMig.Name)\migration.sql" -ForegroundColor Gray
}
Write-Host ""
Write-Host "  2. Commitea los cambios:" -ForegroundColor White
Write-Host "     git add prisma/ package.json" -ForegroundColor Gray
Write-Host "     git commit -m 'chore: consolidate migrations - v1 baseline for prod deploy'" -ForegroundColor Gray
Write-Host ""
Write-Host "  3. Verifica que el app funciona:" -ForegroundColor White
Write-Host "     npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "  4. Para produccion Railway ejecutara automaticamente:" -ForegroundColor White
Write-Host "     prisma migrate deploy && node dist/src/server.js" -ForegroundColor Gray
Write-Host ""
Write-Host "  5. Post-deploy en prod (una sola vez): sembrar admin + catalogos:" -ForegroundColor White
Write-Host "     DATABASE_URL='<prod_url>' npx ts-node prisma/seed.ts" -ForegroundColor Gray
Write-Host ""
