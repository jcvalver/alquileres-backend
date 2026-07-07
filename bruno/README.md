# 🧪 Bruno Collection - Alquileres API

Colección de endpoints para probar la API del sistema de gestión de alquileres.

## 📦 Estructura

```
bruno/
├── Auth/
│   └── Login.bru
├── Departamentos/
│   ├── Listar.bru
│   ├── Crear.bru
│   ├── ObtenerPorId.bru
│   ├── Actualizar.bru
│   └── Eliminar.bru
├── Inquilinos/
│   ├── Listar.bru
│   └── Crear.bru
├── Contratos/
│   ├── Listar.bru
│   ├── Crear.bru
│   ├── Vigentes.bru
│   └── Vencidos.bru
├── Pagos/
│   ├── Listar.bru
│   ├── Crear.bru
│   ├── Deudas.bru
│   └── AgrupadosPorContrato.bru
├── Reportes/
│   ├── Dashboard.bru
│   ├── PagosPorPeriodo.bru
│   ├── Atrasados.bru
│   ├── Evolucion.bru
│   └── ContratosActivos.bru
├── Usuarios/
│   ├── Listar.bru
│   ├── Me.bru
│   └── Crear.bru
├── Catalogos/
│   ├── EstadosDepartamento.bru
│   ├── EstadosContrato.bru
│   ├── EstadosPago.bru
│   └── TiposPago.bru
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

1. ✅ **Auth > Login** - Obtener token
2. ✅ **Catalogos** - Ver estados y tipos disponibles
3. ✅ **Usuarios > Mi Usuario** - Verificar usuario autenticado
4. ✅ **Departamentos > Listar** - Ver departamentos existentes
5. ✅ **Inquilinos > Listar** - Ver inquilinos existentes
6. ✅ **Contratos > Listar** - Ver contratos existentes
7. ✅ **Pagos > Listar** - Ver pagos registrados
8. ✅ **Reportes > Dashboard** - Ver resumen general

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

## 🛠️ Tips

1. **Editar requests**: Haz clic en cualquier request para modificar URL, headers, body
2. **Guardar variables**: El token se guarda automáticamente en `bruno/environments.json`
3. **Ver respuestas**: Bruno muestra la respuesta JSON formateada automáticamente
4. **Historial**: Todos los requests quedan en el historial de Bruno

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
