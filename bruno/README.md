# 🧪 Bruno Collection - Alquileres API

Colección de endpoints para probar la API del sistema de gestión de alquileres.

## 📦 Estructura

```
bruno/
├── Auth/
│   ├── Login.bru
│   └── Register.bru ⭐ [NUEVO]
├── Usuarios/
│   ├── Listar.bru
│   ├── ObtenerPorId.bru ⭐ [NUEVO]
│   ├── Editar.bru ⭐ [NUEVO]
│   ├── Eliminar.bru ⭐ [NUEVO]
│   ├── Crear.bru (Redirige a Auth/Register)
│   └── Me.bru (No implementado)
├── Propietarios/
│   ├── Listar.bru (Admin)
│   ├── ListarDisponibles.bru ✓ [ACTUALIZADO - Ahora Protegido]
│   ├── ListarTodos.bru ✓ [DEPRECADO - Igual a Listar]
│   ├── ListarDisponiblesConUsuarioId.bru ✓ [DEPRECADO - Igual a Listar]
│   ├── ObtenerPorId.bru
│   ├── Crear.bru
│   ├── Actualizar.bru
│   └── Eliminar.bru
├── Inquilinos/
│   ├── Listar.bru
│   ├── ListarDisponiblesConUsuarioId.bru ✓ [ACTUALIZADO - Ahora Protegido]
│   ├── ObtenerPorId.bru
│   ├── Crear.bru
│   ├── Actualizar.bru
│   └── Eliminar.bru
├── Departamentos/
│   ├── Listar.bru
│   ├── ObtenerPorId.bru
│   ├── Crear.bru
│   ├── Actualizar.bru
│   ├── Eliminar.bru
│   └── MiDepartamentoActual.bru ⭐ [NUEVO]
├── Contratos/
│   ├── Listar.bru
│   ├── ObtenerPorId.bru ⭐ [NUEVO]
│   ├── Crear.bru
│   ├── Actualizar.bru ⭐ [NUEVO]
│   ├── Eliminar.bru ⭐ [NUEVO]
│   ├── Vigentes.bru
│   ├── Vencidos.bru
│   ├── PorVencer.bru ⭐ [NUEVO]
│   └── Resumen.bru ⭐ [NUEVO]
├── Pagos/
│   ├── Listar.bru
│   ├── ObtenerPorId.bru ⭐ [NUEVO]
│   ├── Crear.bru
│   ├── Actualizar.bru ⭐ [NUEVO]
│   ├── Eliminar.bru ⭐ [NUEVO]
│   ├── Deudas.bru
│   ├── AgrupadosPorContrato.bru
│   └── ResumenMensual.bru ⭐ [NUEVO]
├── Reportes/
│   ├── ResumenGeneral.bru ⭐ [NUEVO]
│   ├── Dashboard.bru
│   ├── PagosPorPeriodo.bru
│   ├── Atrasados.bru
│   ├── Evolucion.bru
│   └── ContratosActivos.bru
├── Catalogos/
│   ├── EstadosDepartamento.bru
│   ├── EstadosContrato.bru
│   ├── EstadosPago.bru
│   └── TiposPago.bru
├── RESPONSE_SCHEMAS.md ⭐ [NUEVO - Documentación]
└── bruno.json
```

## 🚀 Cómo Usar

### 1. Abrir en Bruno
```bash
# Abre la carpeta 'bruno' como colección en Bruno
# File > Open Collection > alquileres-backend/bruno
```

### 2. Ejecutar Login Primero
**⚠️ MUY IMPORTANTE**: Siempre ejecuta el endpoint `Auth > Login` primero.

Esto guardará el JWT token en la variable `{{token}}` para usar en los demás requests.

```
Email: admin@example.com
Password: admin123
```

### 3. Usar los Endpoints

Una vez autenticado, todos los endpoints están listos para usar. El token se incluye automáticamente en los headers de autenticación.

## 📋 Flujo de Prueba Recomendado

### 1️⃣ Autenticación
- ✅ **Auth > Login** - Obtener token (credenciales: admin@example.com / admin123)
- ✅ **Auth > Register** - Crear nuevo usuario como admin (requiere token)

### 2️⃣ Gestión de Usuarios
- ✅ **Usuarios > Listar** - Ver todos los usuarios
- ✅ **Usuarios > ObtenerPorId** - Obtener usuario específico
- ✅ **Usuarios > Editar** - Actualizar datos de usuario (⚠️ No permite cambiar rol/vinculación)
- ✅ **Usuarios > Eliminar** - Eliminar usuario

### 3️⃣ Gestión de Entidades Principales
- ✅ **Catalogos** - Ver estados y tipos disponibles
- ✅ **Propietarios** - Listar, obtener, crear, actualizar, eliminar (admin)
- ✅ **Inquilinos** - Listar, obtener, crear, actualizar, eliminar (admin/propietario)
- ✅ **Departamentos** - CRUD de departamentos
- ✅ **Contratos** - CRUD y listado de contratos
- ✅ **Pagos** - CRUD y deudas

### 4️⃣ Análisis y Reportes
- ✅ **Reportes > Dashboard** - Resumen general
- ✅ **Reportes > PagosPorPeriodo** - Análisis de pagos
- ✅ **Reportes > Atrasados** - Pagos pendientes
- ✅ **Reportes > Evolucion** - Histórico de datos
- ✅ **Reportes > ContratosActivos** - Contratos vigentes

## 🔐 Autenticación

El token JWT se guarda automáticamente en la variable `token` después de hacer login.

Todos los endpoints (excepto Auth > Login) incluyen:
```
Authorization: Bearer {{token}}
```

Si el token expira, simplemente vuelve a ejecutar **Auth > Login**.

## 👥 Credenciales de Prueba

Después de ejecutar el seed de la BD:

### Admin
- **Email**: admin@example.com
- **Password**: admin123
- **Permisos**: Acceso completo a toda la API

### Propietario
- **Email**: propietario@example.com
- **Password**: prop123
- **Permisos**: Gestiona sus departamentos, inquilinos y contratos

### Inquilino
- **Email**: inquilino@example.com
- **Password**: inqui123
- **Permisos**: Solo ve sus contratos y pagos

## 🎯 Endpoints Principales

### 🏢 Departamentos
- `GET /api/departamentos` - Listar todos
- `POST /api/departamentos` - Crear
- `GET /api/departamentos/1` - Obtener por ID
- `PUT /api/departamentos/1` - Actualizar
- `DELETE /api/departamentos/1` - Eliminar

### 👤 Inquilinos
- `GET /api/inquilinos` - Listar todos
- `POST /api/inquilinos` - Crear
- `DELETE /api/inquilinos/1` - Eliminar

### 📋 Contratos
- `GET /api/contratos` - Listar todos
- `POST /api/contratos` - Crear
- `GET /api/contratos/vigentes` - Contratos activos
- `GET /api/contratos/vencidos` - Contratos terminados
- `DELETE /api/contratos/1` - Eliminar

### 💰 Pagos
- `GET /api/pagos` - Listar todos
- `POST /api/pagos` - Crear pago
- `GET /api/pagos/deudas` - Ver deudas pendientes
- `GET /api/pagos/agrupados/contrato` - Agrupar por contrato
- `DELETE /api/pagos/1` - Eliminar pago

### 📊 Reportes
- `GET /api/reportes/dashboard` - KPIs principales
- `GET /api/reportes/pagos?mes=1&anio=2025` - Pagos por período
- `GET /api/reportes/atrasados` - Pagos atrasados
- `GET /api/reportes/evolucion?meses=6` - Evolución últimos 6 meses
- `GET /api/reportes/contratos/activos` - Contratos activos

## 🔍 Validación de Respuestas

Cada endpoint debe retornar:
- **200/201**: OK - Operación exitosa
- **400**: Bad Request - Validación fallida (revisar el body)
- **401**: Unauthorized - Token inválido o expirado (hacer login nuevamente)
- **403**: Forbidden - Permiso insuficiente (verificar rol del usuario)
- **404**: Not Found - Recurso no existe
- **500**: Server Error - Revisar logs del servidor

## ⚠️ Políticas de Validación de Usuarios

### Crear Usuario (POST /api/auth/register)
**Campos requeridos:**
- `nombre` (string): Máx 50 caracteres
- `email` (string): Debe ser único
- `password` (string): Debe ser fuerte (mayús, minús, número, carácter especial, 6-30 chars)
- `rol` (string): "admin", "propietario", "inquilino"
- `propietario_id` (optional): ID del propietario a vincular (si rol=propietario)
- `inquilino_id` (optional): ID del inquilino a vincular (si rol=inquilino)

**Reglas:**
- El admin puede crear usuarios con cualquier rol
- Los usuarios sin autenticación solo pueden crear propietarios (valor por defecto)
- No se puede crear usuarios sin vinculación cuando se asigna rol propietario/inquilino

### Editar Usuario (PUT /api/users/:id)
**⚠️ RESTRICCIONES CRÍTICAS:**
1. ✋ **NO se puede cambiar el ROL** una vez creado
   - Respuesta 400: "No se puede cambiar el rol de un usuario existente"
   - Solución: Crear un nuevo usuario

2. ✋ **NO se puede cambiar la vinculación** (propietario_id / inquilino_id)
   - Respuesta 400: "No se puede cambiar la vinculación de un usuario existente"
   - Solución: Crear un nuevo usuario si necesita otra vinculación

**Campos editables:**
- `nombre`
- `email`
- `password` (con validación de fortaleza)
- `activo`

## 🛠️ Tips

1. **Editar requests**: Haz clic en cualquier request para modificar URL, headers, body
2. **Guardar variables**: El token se guarda automáticamente en `bruno/environments.json`
3. **Ver respuestas**: Bruno muestra la respuesta JSON formateada automáticamente
4. **Historial**: Todos los requests quedan en el historial de Bruno
5. **Validación de políticas**: Si ves error 400, verifica los campos que intentas cambiar

## ⚠️ Notas Importantes

- El servidor debe estar corriendo en `http://localhost:4000`
- La BD debe tener datos (ejecuta seed si es necesario)
- Algunos endpoints requieren que hayas creado recursos primero (e.g., no puedes crear contrato sin departamento e inquilino)
- Los IDs usados (1, 2, etc) deben ajustarse según tus datos reales

## 📝 Modificar Requests

Para personalizar los requests:

1. Abre cualquier archivo `.bru`
2. Modifica la URL, body o headers según necesites
3. Los cambios se guardan automáticamente

Ejemplo: Para cambiar el ID en `Obtener por ID`, reemplaza:
```
GET /api/departamentos/1
```
Con:
```
GET /api/departamentos/2
```
