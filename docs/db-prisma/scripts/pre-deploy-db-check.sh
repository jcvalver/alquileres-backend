#!/bin/bash
# DATABASE_PRE_DEPLOY_CHECK.sh
# Ejecutar ANTES de cualquier deployment a producción
# Usage: bash scripts/pre-deploy-db-check.sh

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}🗄️  DATABASE PRE-DEPLOY VALIDATION CHECKLIST${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════${NC}\n"

# Color output helper
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Track failures
FAILED_CHECKS=0

# ============================================================================
# 1. CHECK: Git Status
# ============================================================================
echo -e "${BLUE}[1/8] Git Status${NC}"
if [ -n "$(git status --porcelain)" ]; then
    log_error "Hay cambios sin comitear"
    git status --short
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
else
    log_success "Git limpio, todos los cambios commiteados"
fi
echo ""

# ============================================================================
# 2. CHECK: Prisma Migrations Status
# ============================================================================
echo -e "${BLUE}[2/8] Prisma Migrations Status${NC}"
if ! npx prisma migrate status >/dev/null 2>&1; then
    log_error "Error checking migration status"
    npx prisma migrate status
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
else
    log_success "Migration status verificado"
    # Show details
    MIGRATION_STATUS=$(npx prisma migrate status 2>&1 || true)
    if echo "$MIGRATION_STATUS" | grep -q "following migrations have not yet been applied"; then
        log_warning "Hay migraciones sin aplicar"
        echo "$MIGRATION_STATUS"
        FAILED_CHECKS=$((FAILED_CHECKS + 1))
    else
        log_success "Todas las migraciones están aplicadas"
    fi
fi
echo ""

# ============================================================================
# 3. CHECK: Prisma Generate (TypeScript Types)
# ============================================================================
echo -e "${BLUE}[3/8] Regenerating Prisma Types${NC}"
if npx prisma generate 2>&1 | grep -q "error"; then
    log_error "Error regenerating Prisma types"
    npx prisma generate
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
else
    log_success "Prisma types regenerados correctamente"
fi
echo ""

# ============================================================================
# 4. CHECK: Schema Validation
# ============================================================================
echo -e "${BLUE}[4/8] Validating schema.prisma Syntax${NC}"
if npx prisma validate 2>&1 | grep -q "error"; then
    log_error "Errores en schema.prisma"
    npx prisma validate
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
else
    log_success "schema.prisma es válido"
fi
echo ""

# ============================================================================
# 5. CHECK: TypeScript Compilation
# ============================================================================
echo -e "${BLUE}[5/8] TypeScript Compilation${NC}"
if npm run build >/dev/null 2>&1; then
    log_success "TypeScript compiló correctamente"
else
    log_error "Error compilando TypeScript"
    npm run build
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
fi
echo ""

# ============================================================================
# 6. CHECK: Migration Files Integrity
# ============================================================================
echo -e "${BLUE}[6/8] Checking Migration Files${NC}"
MIGRATION_COUNT=$(find prisma/migrations -name "migration.sql" | wc -l)
log_info "Total migraciones: $MIGRATION_COUNT"

# Check for duplicate timestamps
TIMESTAMPS=$(ls -1 prisma/migrations/ | grep -E "^[0-9]+" | cut -d_ -f1)
UNIQUE_TIMESTAMPS=$(echo "$TIMESTAMPS" | sort -u | wc -l)
TOTAL_TIMESTAMPS=$(echo "$TIMESTAMPS" | wc -l)

if [ "$UNIQUE_TIMESTAMPS" -eq "$TOTAL_TIMESTAMPS" ]; then
    log_success "Todos los timestamps de migraciones son únicos"
else
    log_error "Hay timestamps duplicados en migraciones"
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
fi

# Check for uncommitted migrations
if git ls-files prisma/migrations/ | grep -q .; then
    UNCOMMITTED=$(git status --porcelain -- prisma/migrations/ | wc -l)
    if [ "$UNCOMMITTED" -gt 0 ]; then
        log_warning "Hay archivos de migraciones sin comitear"
        git status --porcelain -- prisma/migrations/
    else
        log_success "Todas las migraciones están commiteadas"
    fi
else
    log_warning "No hay archivos de migraciones en git"
fi
echo ""

# ============================================================================
# 7. CHECK: Database Connection (if .env exists)
# ============================================================================
echo -e "${BLUE}[7/8] Database Connection${NC}"
if [ -f .env ] && grep -q "DATABASE_URL" .env; then
    log_info "Intentando conectar a BD..."
    if npx prisma db execute --stdin < /dev/null >/dev/null 2>&1; then
        log_success "Conexión a BD exitosa"
    else
        log_warning "No se puede conectar a BD (normal si no hay .env local)"
    fi
else
    log_warning ".env no encontrado o sin DATABASE_URL (normal en pre-deploy)"
fi
echo ""

# ============================================================================
# 8. CHECK: Environment Files
# ============================================================================
echo -e "${BLUE}[8/8] Environment Files${NC}"

# Check .env is in .gitignore
if grep -q "^\.env" .gitignore 2>/dev/null; then
    log_success ".env está en .gitignore"
else
    log_warning ".env no encontrado en .gitignore"
fi

# Check .env.example exists
if [ -f .env.example ]; then
    log_success ".env.example exists"
    if grep -q "DATABASE_URL" .env.example; then
        log_success ".env.example contiene DATABASE_URL placeholder"
    else
        log_warning ".env.example no documenta DATABASE_URL"
    fi
else
    log_error ".env.example NO EXISTE"
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
fi
echo ""

# ============================================================================
# SUMMARY
# ============================================================================
echo -e "${BLUE}════════════════════════════════════════════════════════${NC}"
if [ "$FAILED_CHECKS" -eq 0 ]; then
    echo -e "${GREEN}✅ TODOS LOS CHECKS PASARON - LISTO PARA DEPLOY${NC}"
    echo -e "${BLUE}════════════════════════════════════════════════════════${NC}\n"
    
    echo -e "${BLUE}Próximos pasos:${NC}"
    echo "1. Push a GitHub: git push origin main"
    echo "2. Railway: Auto-deploy detectará cambios"
    echo "3. Verificar logs en Railway Dashboard"
    echo "4. Test: curl https://tu-backend.up.railway.app/api/health"
    
    exit 0
else
    echo -e "${RED}❌ $FAILED_CHECKS CHECK(S) FALLARON - NO DESPLEGAR${NC}"
    echo -e "${BLUE}════════════════════════════════════════════════════════${NC}\n"
    
    echo -e "${YELLOW}Acciones recomendadas:${NC}"
    echo "1. Revisar los errores arriba"
    echo "2. Arreglar en local: git status && git diff"
    echo "3. Crear migraciones: npx prisma migrate dev"
    echo "4. Re-ejecutar este script"
    
    exit 1
fi
