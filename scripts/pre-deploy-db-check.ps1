#!/usr/bin/env pwsh
# =============================================================================
# pre-deploy-db-check.ps1
#
# PROPOSITO: Validar que todo esta listo antes de hacer deploy a produccion.
# Ejecutar SIEMPRE antes de push a main / trigger de deploy en Railway.
#
# USO:
#   cd backend/alquileres-backend
#   .\scripts\pre-deploy-db-check.ps1
#
# O via npm:
#   npm run db:check:pre-deploy
# =============================================================================

$ErrorActionPreference = "Stop"

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
function Write-Header($text) {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "  $text" -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
}

function Write-Check($number, $total, $text) {
    Write-Host ""
    Write-Host "[$number/$total] $text" -ForegroundColor Blue
}

function Write-Ok($text)   { Write-Host "  OK  $text" -ForegroundColor Green }
function Write-Warn($text) { Write-Host "  --  $text" -ForegroundColor Yellow }
function Write-Fail($text) { Write-Host "  !!  $text" -ForegroundColor Red }

$FAILED = 0
$TOTAL_CHECKS = 8

Write-Header "DATABASE PRE-DEPLOY VALIDATION CHECKLIST"

# ---------------------------------------------------------------------------
# [1/8] Git status limpio
# ---------------------------------------------------------------------------
Write-Check 1 $TOTAL_CHECKS "Git Status"

$gitDirty = git status --porcelain 2>&1
if ($gitDirty) {
    Write-Fail "Hay cambios sin commitear"
    git status --short
    $FAILED++
} else {
    Write-Ok "Git limpio - todos los cambios commiteados"
}

# ---------------------------------------------------------------------------
# [2/8] Prisma migrate status
# ---------------------------------------------------------------------------
Write-Check 2 $TOTAL_CHECKS "Prisma Migrations Status"

$migrateStatus = npx prisma migrate status 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Fail "Error al verificar estado de migraciones"
    Write-Host $migrateStatus
    $FAILED++
} elseif ($migrateStatus -match "have not yet been applied") {
    Write-Fail "Hay migraciones pendientes sin aplicar en la DB"
    Write-Host $migrateStatus
    $FAILED++
} elseif ($migrateStatus -match "up to date") {
    Write-Ok "Database schema is up to date"
} else {
    Write-Warn "Estado de migraciones no determinado - revisar manualmente"
    Write-Host $migrateStatus
}

# ---------------------------------------------------------------------------
# [3/8] Prisma generate (tipos TypeScript)
# ---------------------------------------------------------------------------
Write-Check 3 $TOTAL_CHECKS "Prisma Generate (TypeScript Types)"

$genOutput = npx prisma generate 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Fail "Error al regenerar tipos de Prisma"
    Write-Host $genOutput
    $FAILED++
} else {
    Write-Ok "Prisma Client generado correctamente"
}

# ---------------------------------------------------------------------------
# [4/8] Prisma validate (sintaxis schema.prisma)
# ---------------------------------------------------------------------------
Write-Check 4 $TOTAL_CHECKS "Validar schema.prisma"

$validateOutput = npx prisma validate 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Fail "schema.prisma tiene errores de sintaxis"
    Write-Host $validateOutput
    $FAILED++
} else {
    Write-Ok "schema.prisma es valido"
}

# ---------------------------------------------------------------------------
# [5/8] TypeScript build
# ---------------------------------------------------------------------------
Write-Check 5 $TOTAL_CHECKS "TypeScript Compilation (npm run build)"

$buildOutput = npm run build 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Fail "El build de TypeScript fallo"
    Write-Host $buildOutput
    $FAILED++
} else {
    Write-Ok "TypeScript compilo sin errores"
}

# ---------------------------------------------------------------------------
# [6/8] Integridad de archivos de migraciones
# ---------------------------------------------------------------------------
Write-Check 6 $TOTAL_CHECKS "Integridad de Migraciones"

$migDirs = Get-ChildItem "prisma\migrations" -Directory
$migCount = $migDirs.Count
Write-Host "  Total migraciones: $migCount" -ForegroundColor Gray

# Timestamps unicos
$timestamps = $migDirs.Name | ForEach-Object { ($_ -split "_")[0] }
$uniqueTimestamps = ($timestamps | Sort-Object -Unique).Count
if ($uniqueTimestamps -ne $migCount) {
    Write-Fail "Hay timestamps duplicados en las migraciones"
    $FAILED++
} else {
    Write-Ok "Todos los timestamps de migraciones son unicos"
}

# Todas commiteadas en git
$uncommitted = git status --porcelain -- prisma/migrations/ 2>&1
if ($uncommitted) {
    Write-Fail "Hay migraciones sin commitear en git"
    Write-Host $uncommitted
    $FAILED++
} else {
    Write-Ok "Todas las migraciones estan commiteadas en git"
}

# Cada directorio tiene su migration.sql
$missingSQL = $migDirs | Where-Object { -not (Test-Path "$($_.FullName)\migration.sql") }
if ($missingSQL) {
    Write-Fail "Migraciones sin migration.sql: $($missingSQL.Name -join ', ')"
    $FAILED++
} else {
    Write-Ok "Cada migracion tiene su migration.sql"
}

# ---------------------------------------------------------------------------
# [7/8] Conexion a la base de datos
# ---------------------------------------------------------------------------
Write-Check 7 $TOTAL_CHECKS "Conexion a la Base de Datos"

if (-not (Test-Path ".env")) {
    Write-Warn ".env no encontrado - saltando check de conexion"
} else {
    $connTest = "SELECT 1 AS ok;" | npx prisma db execute --stdin 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Ok "Conexion a la BD exitosa"
    } else {
        Write-Fail "No se puede conectar a la BD - verificar DATABASE_URL en .env"
        Write-Host "  $($connTest | Select-Object -First 3)" -ForegroundColor Gray
        $FAILED++
    }
}

# ---------------------------------------------------------------------------
# [8/8] Archivos de entorno
# ---------------------------------------------------------------------------
Write-Check 8 $TOTAL_CHECKS "Archivos de Entorno"

# .env en .gitignore
if (Test-Path ".gitignore") {
    $gitignore = Get-Content ".gitignore"
    if ($gitignore | Where-Object { $_ -match "^\.env" }) {
        Write-Ok ".env esta en .gitignore"
    } else {
        Write-Fail ".env NO esta en .gitignore - riesgo de exponer credenciales"
        $FAILED++
    }
} else {
    Write-Warn ".gitignore no encontrado"
}

# .env.example existe
if (Test-Path ".env.example") {
    Write-Ok ".env.example existe"
    $exampleContent = Get-Content ".env.example" -Raw
    if ($exampleContent -match "DATABASE_URL") {
        Write-Ok ".env.example documenta DATABASE_URL"
    } else {
        Write-Warn ".env.example no documenta DATABASE_URL"
    }
    if ($exampleContent -match "JWT_SECRET") {
        Write-Ok ".env.example documenta JWT_SECRET"
    } else {
        Write-Warn ".env.example no documenta JWT_SECRET"
    }
} else {
    Write-Fail ".env.example NO existe - sin referencia de variables requeridas"
    $FAILED++
}

# ---------------------------------------------------------------------------
# RESUMEN FINAL
# ---------------------------------------------------------------------------
Write-Host ""
Write-Host "================================================" -ForegroundColor Cyan

if ($FAILED -eq 0) {
    Write-Host "  TODOS LOS CHECKS PASARON - LISTO PARA DEPLOY" -ForegroundColor Green
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "  Proximos pasos:" -ForegroundColor White
    Write-Host "    1. git push origin main" -ForegroundColor Gray
    Write-Host "    2. Railway detecta el push y ejecuta el deploy" -ForegroundColor Gray
    Write-Host "    3. Verificar logs en Railway Dashboard" -ForegroundColor Gray
    Write-Host "    4. Test: curl https://tu-backend.up.railway.app/api/health" -ForegroundColor Gray
    Write-Host ""
    exit 0
} else {
    Write-Host "  $FAILED CHECK(S) FALLARON - NO DESPLEGAR" -ForegroundColor Red
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "  Acciones recomendadas:" -ForegroundColor White
    Write-Host "    1. Revisar los errores marcados con '!!' arriba" -ForegroundColor Gray
    Write-Host "    2. Para cambios en BD: npx prisma migrate dev --name 'descripcion'" -ForegroundColor Gray
    Write-Host "    3. Para build roto: npm run build y corregir errores TypeScript" -ForegroundColor Gray
    Write-Host "    4. Re-ejecutar: npm run db:check:pre-deploy" -ForegroundColor Gray
    Write-Host ""
    exit 1
}
