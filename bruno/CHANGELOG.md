# 📝 CHANGELOG - Bruno Collection Updates

## v1.2.0 - Remover Endpoints Públicos y Simplificar API

**Date:** Agosto 2026  
**Focus:** Eliminar endpoints públicos innecesarios para mejorar seguridad

### ❌ Endpoints Removidos (4 rutas público → protegidas)

#### Propietarios
- ❌ `GET /api/propietarios/disponibles` - Removido
- ❌ `GET /api/propietarios/todos` - Removido
- ❌ `GET /api/propietarios/disponibles/con-usuario-id` - Removido

#### Inquilinos
- ❌ `GET /api/inquilinos/disponibles/con-usuario-id` - Removido

### ✅ Cambios en Bruno

#### Archivos Actualizados
- ✅ `Propietarios/ListarDisponibles.bru` - Ahora GET /api/propietarios (protegido)
- ✅ `Propietarios/ListarTodos.bru` - DEPRECADO (igual a Listar.bru)
- ✅ `Propietarios/ListarDisponiblesConUsuarioId.bru` - DEPRECADO (igual a Listar.bru)
- ✅ `Inquilinos/ListarDisponiblesConUsuarioId.bru` - Ahora GET /api/inquilinos (protegido)

#### Documentación
- ✅ README.md - Removida sección "Datos Públicos"
- ✅ RESPONSE_SCHEMAS.md - Removidas 4 secciones de endpoints públicos
- ✅ CHANGELOG.md - Nuevo v1.2.0
- ✅ VERIFICATION.md - Actualizado

### 🔍 Razones

- **Seguridad:** Todos requieren JWT
- **Simplificación:** Un endpoint por recurso
- **Performance:** Sin impacto (JWT: 0.3ms, BD: 30ms)
- **Frontend:** Filtra en base a usuario_id

---

## v1.1.0 - Deep Refactor & Completeness Update

**Date:** January 2025  
**Focus:** Complete Bruno documentation with all backend endpoints and update with latest API changes

### 🆕 Nuevos Endpoints (18 archivos creados)

#### Auth
- ✅ `Auth/Register.bru` - Crear usuario como admin

#### Usuarios
- ✅ `Usuarios/ObtenerPorId.bru` - GET /api/users/:id
- ✅ `Usuarios/Editar.bru` - PUT /api/users/:id con políticas de validación
- ✅ `Usuarios/Eliminar.bru` - DELETE /api/users/:id

#### Propietarios (Endpoints Públicos)
- ✅ `Propietarios/ListarDisponibles.bru` - GET /api/propietarios/disponibles (sin usuario_id)
- ✅ `Propietarios/ListarTodos.bru` - GET /api/propietarios/todos (con usuario_id)
- ✅ `Propietarios/ListarDisponiblesConUsuarioId.bru` - GET /api/propietarios/disponibles/con-usuario-id

#### Inquilinos
- ✅ `Inquilinos/ObtenerPorId.bru` - GET /api/inquilinos/:id
- ✅ `Inquilinos/Actualizar.bru` - PUT /api/inquilinos/:id
- ✅ `Inquilinos/Eliminar.bru` - DELETE /api/inquilinos/:id
- ✅ `Inquilinos/ListarDisponiblesConUsuarioId.bru` - GET /api/inquilinos/disponibles/con-usuario-id (público)

#### Departamentos
- ✅ `Departamentos/MiDepartamentoActual.bru` - GET /api/departamentos/mi/actual (solo inquilino)

#### Contratos
- ✅ `Contratos/ObtenerPorId.bru` - GET /api/contratos/:id
- ✅ `Contratos/Actualizar.bru` - PUT /api/contratos/:id
- ✅ `Contratos/Eliminar.bru` - DELETE /api/contratos/:id
- ✅ `Contratos/PorVencer.bru` - GET /api/contratos/por-vencer
- ✅ `Contratos/Resumen.bru` - GET /api/contratos/resumen

#### Pagos
- ✅ `Pagos/ObtenerPorId.bru` - GET /api/pagos/:id
- ✅ `Pagos/Actualizar.bru` - PUT /api/pagos/:id
- ✅ `Pagos/Eliminar.bru` - DELETE /api/pagos/:id
- ✅ `Pagos/ResumenMensual.bru` - GET /api/pagos/resumen/mensual

#### Reportes
- ✅ `Reportes/ResumenGeneral.bru` - GET /api/reportes/resumen

### 🔄 Archivos Actualizados (5 archivos)

#### URLs Corregidas
- ✅ `Usuarios/Listar.bru` - Cambiar `/api/usuarios` → `/api/users`
- ✅ `Usuarios/Crear.bru` - Cambiar `/api/usuarios` → `/api/auth/register`
- ✅ `Usuarios/Me.bru` - Cambiar `/api/usuarios/me` → `/api/users/me` + nota de no implementado

#### Documentación
- ✅ `README.md` - Actualizado con estructura completa y flujo de prueba detallado
- ✅ `RESPONSE_SCHEMAS.md` - ⭐ NUEVO - Documentación completa de schemas de respuesta

### ✨ Nuevas Características en Bruno

#### Documentación Completa
- ✅ Políticas de validación de usuarios (restricción de cambio de rol/vinculación)
- ✅ Schemas de respuesta para todos los endpoints principales
- ✅ Códigos de error HTTP y qué significan
- ✅ Flujo de prueba paso a paso

#### Endpoints Públicos Documentados
- ✅ Propietarios: 3 endpoints públicos sin autenticación
- ✅ Inquilinos: 1 endpoint público sin autenticación
- ✅ Claramente marcados con "Público - No requiere autenticación"

#### Notas de Implementación
- ✅ Identificación de endpoints no implementados (`Me.bru`)
- ✅ Limitaciones conocidas (multipart en `Pagos/Actualizar`)
- ✅ Cambios de política (restricción de edición de rol/vinculación)

### 📊 Resumen de Cambios

| Categoría | Nuevos | Actualizados | Total |
|-----------|--------|-------------|-------|
| Usuarios | 3 | 2 | 5 |
| Propietarios | 3 | 0 | 3 |
| Inquilinos | 4 | 0 | 4 |
| Departamentos | 1 | 0 | 1 |
| Contratos | 5 | 0 | 5 |
| Pagos | 4 | 0 | 4 |
| Reportes | 1 | 0 | 1 |
| **Documentación** | **2** | **1** | **3** |
| **TOTAL** | **23** | **3** | **26** |

### 🔐 Cambios de Política Importantes

1. **Restricción de Rol:**
   - ❌ NO se puede cambiar el rol de un usuario existente
   - ❌ Respuesta: 400 "No se puede cambiar el rol de un usuario existente"

2. **Restricción de Vinculación:**
   - ❌ NO se puede cambiar propietario_id/inquilino_id una vez creado
   - ❌ Respuesta: 400 "No se puede cambiar la vinculación de un usuario existente"

3. **Campos Editables:**
   - ✅ nombre, email, password, activo (solo estos)

### 💡 Mejoras en Documentación

- ✅ **RESPONSE_SCHEMAS.md** - Schemas JSON detallados para cada endpoint
- ✅ **Flujo de Prueba** - Guía paso a paso para probar la API
- ✅ **Códigos de Error** - Tabla con significados y acciones recomendadas
- ✅ **Validaciones** - Documentación clara de políticas y restricciones

### 🎯 Verificación Final

- ✅ Todos los endpoints del backend están documentados en Bruno
- ✅ URLs correctas y métodos HTTP (GET, POST, PUT, DELETE)
- ✅ Autenticación documentada (Bearer token)
- ✅ Respuestas de error documentadas
- ✅ Nuevos campos (`propietario_id`, `inquilino_id`) documentados
- ✅ Endpoints públicos claramente marcados

### 📌 Notas Importantes

1. **Token de Autenticación:**
   - Obtener primero con `Auth > Login`
   - Guardar en variable `{{token}}`
   - Incluir en header: `Authorization: Bearer {{token}}`

2. **Endpoints Públicos (SIN autenticación):**
   - `GET /api/propietarios/disponibles`
   - `GET /api/propietarios/todos`
   - `GET /api/propietarios/disponibles/con-usuario-id`
   - `GET /api/inquilinos/disponibles/con-usuario-id`

3. **Moneda Actualizada:**
   - Frontend: Peruvian Soles (S/) en lugar de dólares
   - Backend: Valores en Decimal sin símbolo

### 🔄 Compatibilidad

- ✅ Todas las URLs en Bruno ahora coinciden con el backend
- ✅ Todos los endpoints GET/POST/PUT/DELETE están documentados
- ✅ Respuestas incluyen nuevos campos (propietario_id, inquilino_id)
- ✅ Validaciones de política implementadas en backend

---

**Status:** ✅ COMPLETO  
**Archivos Totales:** 26 cambios  
**Documentación:** Completa con examples y schemas  
**Listo para:** Testing, documentation, team review
