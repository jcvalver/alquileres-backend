# 📋 CHECKLIST DE DEPLOYMENT A PRODUCCIÓN
## Base de Datos - Guía Paso a Paso

Fecha de Deployment: ____________  
Versión: ____________  
Responsable: ____________  

---

## ✅ FASE 1: VALIDACIÓN LOCAL (Dev Environment)

### 1.1 Sincronización de Código

- [ ] **Git Status Limpio**
  ```bash
  git status
  # Esperado: "nothing to commit, working tree clean"
  ```
  
- [ ] **Schema.prisma Correcto**
  ```bash
  cat prisma/schema.prisma | head -20
  # Verificar: datasource db { provider = "postgresql" }
  ```

- [ ] **Todas las Migraciones Commiteadas**
  ```bash
  git log --oneline -- prisma/migrations/ | head -5
  # Esperado: historial de migraciones
  ```

### 1.2 Validación de Estructura

- [ ] **Prisma Generate**
  ```bash
  npx prisma generate
  # Esperado: "✔ Generated Prisma Client"
  ```

- [ ] **Validar Schema Sintaxis**
  ```bash
  npx prisma validate
  # Esperado: Sin errores
  ```

- [ ] **TypeScript Build**
  ```bash
  npm run build
  # Esperado: Sin errores, dist/ generado
  ```

- [ ] **Tipos TypeScript**
  ```bash
  npm run db:validate
  # Esperado: tsc --noEmit sin errores
  ```

### 1.3 Validación de Migraciones

- [ ] **Estado de Migraciones en Local**
  ```bash
  npm run db:migrate:status
  # Esperado: "All migrations have been applied"
  ```

- [ ] **Revisar Últimas Migraciones**
  ```bash
  ls -lah prisma/migrations/ | tail -5
  # Ver timestamps y nombres descriptivos
  ```

- [ ] **Leer SQL de Última Migración**
  ```bash
  # Identificar última:
  ls -1 prisma/migrations | sort | tail -1
  # Leer:
  cat "prisma/migrations/[nombre]/migration.sql"
  # Verificar: Sintaxis correcta, sin operaciones destructivas
  ```

- [ ] **Audit Trail de Migraciones**
  ```bash
  git log --oneline -- prisma/migrations/ | head -10
  # Revisar: Cada migración tiene descripción clara
  ```

### 1.4 Base de Datos Local

- [ ] **BD Local Sincronizada**
  ```bash
  # Si BD local existe y updated:
  npx prisma migrate status
  # Esperado: "All migrations have been applied"
  ```

- [ ] **Seeders Ejecutados**
  ```bash
  # Verificar datos test existen:
  npx prisma studio
  # Navegar: usuarios, propietarios, departamentos
  # Verificar: admin@rentas.com existe
  ```

- [ ] **Test de Conexión API**
  ```bash
  npm run dev
  # En otra terminal:
  curl http://localhost:4000/api/health
  # Esperado: { "status": "ok" }
  ```

### 1.5 Pre-Deploy Check Automatizado

- [ ] **Ejecutar Script de Validación**
  ```bash
  bash scripts/pre-deploy-db-check.sh
  # Esperado: ✅ TODOS LOS CHECKS PASARON
  ```

---

## ✅ FASE 2: VERIFICACIÓN EN GITHUB

### 2.1 Revisión de Cambios

- [ ] **Ver Diff en schema.prisma**
  ```bash
  git diff HEAD~5 prisma/schema.prisma
  # Revisar: Solo cambios intencionales
  ```

- [ ] **Ver Migraciones Nuevas**
  ```bash
  git status -- prisma/migrations/
  # Verificar: Solo nuevas migrations, no ediciones
  ```

- [ ] **package.json Actualizado**
  ```bash
  git diff HEAD -- package.json
  # Verificar: Si cambios, son intencionales
  ```

### 2.2 Pull Request (si aplica)

- [ ] **Crear PR a main**
  ```bash
  git push origin feature/branch
  # GitHub: Crear PR
  # Descripción debe incluir:
  # - Cambios en BD
  # - Migraciones nuevas
  # - Datos de seed modificados
  ```

- [ ] **Code Review de Migraciones**
  ```
  - [ ] Revisor leyó todas las migraciones
  - [ ] Revisor verificó que no hay operaciones destructivas
  - [ ] Revisor aprobó cambios
  ```

- [ ] **Merge a main**
  ```bash
  # GitHub: Merge PR
  # Esperado: Sin conflictos
  ```

---

## ✅ FASE 3: SETUP EN RAILWAY

### 3.1 Crear Servicios

- [ ] **PostgreSQL Database Creada**
  ```
  Railway Dashboard:
  - [ ] New Service → PostgreSQL
  - [ ] Database name: "alquileres" (o similar)
  - [ ] Version: Latest
  - [ ] Esperar 2 minutos a que esté lista
  ```

- [ ] **Capturar DATABASE_URL**
  ```
  Railway Dashboard → PostgreSQL service:
  - [ ] Copiar DATABASE_URL completa
  - [ ] Guardarlo en lugar seguro (no commitmear)
  ```

- [ ] **Backend Service Creada**
  ```
  Railway Dashboard:
  - [ ] New Service → Deploy from GitHub
  - [ ] Seleccionar repo alquileres-backend
  - [ ] Branch: main
  - [ ] Railway detecta Node.js automáticamente
  ```

### 3.2 Configurar Variables de Entorno

- [ ] **Agregar DATABASE_URL**
  ```
  Railway → Backend Service → Variables:
  - [ ] DATABASE_URL = [valor capturado]
  ```

- [ ] **Agregar Otras Variables**
  ```
  Railway → Backend Service → Variables:
  - [ ] NODE_ENV = "production"
  - [ ] JWT_SECRET = [generar con: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"]
  - [ ] PORT = [auto - no necesita si Railway lo inyecta]
  - [ ] CORS_ORIGIN = "https://tu-frontend.netlify.app"
  - [ ] STORAGE_PROVIDER = "supabase" (o "local")
  - [ ] SUPABASE_URL = [si supabase]
  - [ ] SUPABASE_SERVICE_ROLE_KEY = [si supabase]
  - [ ] SUPABASE_BUCKET = "alquileres"
  ```

- [ ] **Verificar Variables**
  ```
  Railway → Backend Service → Variables:
  - [ ] Click en cada variable
  - [ ] Verificar valores no están vacíos
  - [ ] Ningún valor tiene caracteres de escape incorrecto
  ```

### 3.3 Desencadenar Deployment

- [ ] **Forzar Deployment**
  ```
  Railway Dashboard → Backend Service:
  - [ ] Click "Deployments"
  - [ ] Click "Deploy" (si no auto-detecta el push)
  - [ ] Esperar 3-5 minutos
  ```

- [ ] **Monitorear Logs**
  ```
  Railway Dashboard → Deployments → Logs:
  - [ ] Ver "Starting application..."
  - [ ] Ver "Applying migration [X/Y]" para cada migración
  - [ ] Ver "Server running on port"
  - [ ] Ver "Database connected"
  - [ ] NO ver errores (search for "error")
  ```

- [ ] **Copiar URL Backend**
  ```
  Railway → Backend Service → Deployments:
  - [ ] Copiar URL (algo como: https://alquileres-backend-production.up.railway.app)
  - [ ] Guardar para usar en Frontend
  ```

---

## ✅ FASE 4: VALIDACIÓN POST-DEPLOYMENT

### 4.1 Health Check

- [ ] **Test Endpoint Health**
  ```bash
  curl https://[TU_BACKEND_URL]/api/health
  # Esperado: { "status": "ok" }
  ```

- [ ] **Ver Logs en Railway**
  ```
  Railway Dashboard → Backend → Logs:
  - [ ] Buscar: "Server running on port"
  - [ ] Buscar: "Database connected"
  - [ ] Buscar: "All migrations have been applied" ✅
  ```

### 4.2 Validar Migraciones Aplicadas

- [ ] **Conectar a BD en Production (Prisma Studio)**
  ```bash
  # Copiar DATABASE_URL de Railway
  DATABASE_URL="postgresql://..." npx prisma studio
  # Browser: http://localhost:5555
  # Verificar:
  # - [ ] Todas las tablas existen
  # - [ ] Columnas son correctas
  # - [ ] Índices presentes
  # - [ ] Foreign keys funcionales
  ```

- [ ] **Revisar Tablas Críticas**
  ```
  Prisma Studio:
  - [ ] usuarios: existe admin user?
  - [ ] roles: existen admin, propietario, inquilino?
  - [ ] estados_pago: existen pendiente, pagado, atrasado?
  - [ ] estados_contrato: existen activo, vencido, cancelado?
  - [ ] departamentos: tabla estructura OK?
  ```

### 4.3 Test de Funcionalidad

- [ ] **Login Test**
  ```bash
  curl -X POST https://[TU_BACKEND_URL]/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@rentas.com","password":"123456"}'
  # Esperado: Token JWT en response
  ```

- [ ] **Endpoint Básico Test**
  ```bash
  # Obtener el token del login anterior
  TOKEN="[token_del_paso_anterior]"
  
  # Test de GET usuarios
  curl https://[TU_BACKEND_URL]/api/users \
    -H "Authorization: Bearer $TOKEN"
  # Esperado: Array de usuarios
  ```

### 4.4 Ejecutar Seeders (Si es Primera Vez)

- [ ] **Verificar si BD está vacía**
  ```bash
  DATABASE_URL="..." npx prisma studio
  # Si usuarios table está vacía → ejecutar seed
  ```

- [ ] **Ejecutar Seeders en Producción**
  ```bash
  # OPCIÓN 1 (recomendado): Via Railway
  # Railway Dashboard → Backend → Command Terminal (si disponible)
  npm run db:seed
  
  # OPCIÓN 2: Local con credentials prod
  DATABASE_URL="postgresql://prod_user:pass@prod_host/prod_db" \
    npm run db:seed
  
  # Verificar: ✅ "Seed completado"
  ```

### 4.5 Verificación Final de Datos

- [ ] **Datos Seedeados Existen**
  ```bash
  DATABASE_URL="..." npx prisma studio
  # Verificar:
  # - [ ] usuarios: 1 admin user (admin@rentas.com)
  # - [ ] roles: 3 roles (admin, propietario, inquilino)
  # - [ ] propietarios: 1 (creado en seed)
  # - [ ] departamentos: 1 (creado en seed)
  # - [ ] inquilinos: 1 (creado en seed)
  # - [ ] contratos: 1 (creado en seed)
  ```

---

## ✅ FASE 5: DEPLOYMENT FRONTEND (Próximo Paso)

### 5.1 Actualizar Configuración Frontend

- [ ] **Actualizar VITE_API_BASE_URL**
  ```bash
  # frontend/.env.production (crea si no existe)
  VITE_API_BASE_URL=https://[TU_BACKEND_URL]
  # NO incluir trailing slash
  ```

- [ ] **Commit y Push**
  ```bash
  cd ../frontend
  git add .env.production
  git commit -m "chore: update backend URL for production"
  git push origin main
  ```

### 5.2 Netlify Auto-Deploy

- [ ] **Frontend Deploy Automático**
  ```
  Netlify Dashboard:
  - [ ] El push a main triggerará auto-build
  - [ ] Esperar 2-3 minutos
  - [ ] Ver logs en Deploys tab
  ```

### 5.3 Verificar Integración Backend ↔ Frontend

- [ ] **Test Completo End-to-End**
  ```
  1. Abrir https://[tu-frontend.netlify.app]
  2. [ ] Login con admin@rentas.com / 123456
  3. [ ] Dashboard carga sin errores
  4. [ ] Navegar a Contratos
  5. [ ] Navegar a Pagos
  6. [ ] Ver que datos seedeados aparecen
  7. [ ] Logout y re-login funciona
  8. [ ] Network tab: todas las llamadas van a backend correcto
  ```

---

## ✅ FASE 6: MONITOREO POST-DEPLOYMENT

### 6.1 Logs y Alertas

- [ ] **Revisar Logs Diariamente (1 Semana)**
  ```bash
  # Cada mañana:
  # Railway Dashboard → Backend → Logs
  # Buscar: "error", "Error", "ERROR"
  # Acción: Si hay errores, revisar e investigar
  ```

- [ ] **Verificar Database Health**
  ```bash
  # Cada 2-3 días:
  DATABASE_URL="..." npx prisma studio
  # Verificar: Tables and data intact
  ```

### 6.2 Renovación de Credenciales

- [ ] **Cambiar Contraseña Admin (IMPORTANTE)**
  ```
  Dentro de 24h post-deployment:
  1. Login a https://[tu-frontend.netlify.app]
  2. Admin account
  3. Change password: cambiar de "123456" a contraseña segura
  4. Notificar a usuarios de cambio
  ```

- [ ] **Cambiar JWT_SECRET (Si Aplica)**
  ```
  (Hacer en ciclo de seguridad, no necesario ahora)
  1. Generar nuevo: node -e "console.log(...)"
  2. Actualizar en Railway env vars
  3. Redeploy
  # Nota: Invalidará todos los tokens activos
  ```

---

## 📊 ESTADO FINAL

```
┌─────────────────────────────────────────────────────┐
│ DEPLOYMENT COMPLETADO                              │
├─────────────────────────────────────────────────────┤
│ ✅ Base de Datos: Sincronizada y Migrada          │
│ ✅ Backend: Running en Railway                     │
│ ✅ Frontend: Running en Netlify                    │
│ ✅ Datos Seedeados: Presentes                      │
│ ✅ E2E Test: Ejecutado                             │
│ ✅ Monitoreo: Configurado                          │
└─────────────────────────────────────────────────────┘
```

---

## 🚨 ROLLBACK PLAN (En Caso de Problema)

### Si Migraciones Fallaron

```bash
# 1. Ver logs en Railway
# 2. Identificar migración que falló
# 3. Opciones:

# OPCIÓN A: Rollback (crear migración inversa)
git log --oneline -- prisma/migrations/ | head -1
# Copiar el nombre de la última migración
# Crear nueva migración que revierta cambios

# OPCIÓN B: Revertir deployment
# GitHub: Revert el commit
# Railway: Auto-redeploy de versión anterior
```

### Si Datos Seedeados Están Mal

```bash
# 1. NUNCA ejecutar reset en prod
# 2. Opción: Actualizar seeders y ejecutar nuevamente
# 3. Si datos corrupted:
#    - Crear migración que "limpie" datos
#    - Ejecutar nuevos seeders
```

---

**Preguntas durante deployment?**

- Revisar DATABASE_STRATEGY.md para más detalles
- Ver logs en Railway Dashboard
- Ejecutar: `npm run db:sync` para validar estado
- Contactar a equipo técnico

**Completado:** _____ (fecha y firma)

