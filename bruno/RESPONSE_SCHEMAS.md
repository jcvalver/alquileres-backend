# 📊 Response Schemas - Alquileres API

Documentación detallada de las respuestas esperadas de cada endpoint.

## 🔑 Usuarios

### GET /api/users - Listar Usuarios
**Status:** 200 OK
```json
[
  {
    "id": "1",
    "nombre": "Admin User",
    "email": "admin@example.com",
    "activo": true,
    "rol_id": 1,
    "propietario_id": null,
    "inquilino_id": null,
    "actualizado_en": "2025-01-15T10:30:00Z"
  },
  {
    "id": "2",
    "nombre": "Juan García",
    "email": "juan@example.com",
    "activo": true,
    "rol_id": 2,
    "propietario_id": "1",
    "inquilino_id": null,
    "actualizado_en": "2025-01-15T10:30:00Z"
  }
]
```

### GET /api/users/:id - Obtener Usuario por ID
**Status:** 200 OK
```json
{
  "id": "1",
  "nombre": "Admin User",
  "email": "admin@example.com",
  "activo": true,
  "rol_id": 1,
  "propietario_id": null,
  "inquilino_id": null,
  "actualizado_en": "2025-01-15T10:30:00Z"
}
```

**Status:** 404 Not Found
```json
{
  "error": "Usuario no encontrado"
}
```

### PUT /api/users/:id - Editar Usuario
**Status:** 200 OK (mismo schema que GET)

**Status:** 400 Bad Request (Política - No permitir cambio de rol)
```json
{
  "error": "No se puede cambiar el rol de un usuario existente. Por política, debe crear un nuevo usuario."
}
```

**Status:** 400 Bad Request (Política - No permitir cambio de vinculación)
```json
{
  "error": "No se puede cambiar la vinculación de un usuario existente"
}
```

### POST /api/auth/register - Crear Usuario
**Status:** 201 Created
```json
{
  "id": "3",
  "nombre": "Nuevo Usuario",
  "email": "nuevo@example.com",
  "rol": "propietario"
}
```

**Status:** 400 Bad Request (Email duplicado)
```json
{
  "error": "El email ya está registrado"
}
```

**Status:** 400 Bad Request (Contraseña débil)
```json
{
  "error": "Debe contener al menos un carácter especial (!@#$%^&* etc)"
}
```

## 🏠 Propietarios

### GET /api/propietarios - Listar (Admin)
**Status:** 200 OK
```json
[
  {
    "id": "1",
    "nombre": "Juan Pérez",
    "telefono": "555-1234",
    "correo": "juan@example.com",
    "activo": true
  }
]
```

## 👥 Inquilinos

### GET /api/inquilinos - Listar
**Status:** 200 OK
```json
[
  {
    "id": "1",
    "nombre": "Carlos",
    "apellido": "García",
    "dni": "12345678",
    "telefono": "555-5678",
    "correo": "carlos@example.com",
    "direccion": "Calle Principal 123",
    "propietario_id": "1",
    "activo": true,
    "usuario_id": null
  }
]
```

### GET /api/inquilinos/:id - Obtener por ID
**Status:** 200 OK (mismo schema que GET /api/inquilinos)

### PUT /api/inquilinos/:id - Actualizar
**Status:** 200 OK (mismo schema que GET)

### DELETE /api/inquilinos/:id - Eliminar
**Status:** 204 No Content

## 🔐 Autenticación

### POST /api/auth/login
**Status:** 200 OK
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "1",
    "nombre": "Admin User",
    "email": "admin@example.com",
    "rol": "admin",
    "propietarioId": null,
    "inquilinoId": null
  }
}
```

**Status:** 400 Bad Request (Credenciales inválidas)
```json
{
  "error": "Email o contraseña incorrectos"
}
```

## ⚠️ Códigos de Error Comunes

| Código | Significado | Acción |
|--------|-------------|--------|
| 400 | Bad Request | Verificar validación de datos/políticas |
| 401 | Unauthorized | Token inválido/expirado - Hacer login |
| 403 | Forbidden | Permiso insuficiente - Verificar rol |
| 404 | Not Found | Recurso no existe |
| 409 | Conflict | Duplicado único o conflicto de datos |
| 500 | Server Error | Error interno - Revisar logs |

## 📝 Cambios Recientes

### v1.0.0
- ✅ Nuevos campos en usuarios: `propietario_id`, `inquilino_id`
- ✅ Nuevos endpoints públicos (ahora deprecados): Propietarios y Inquilinos
- ✅ Políticas de validación: No permitir cambios de rol/vinculación
- ✅ Moneda actualizada: Peruvian Soles (S/) en frontend

### v1.1.0 ✨
- ✅ **Endpoints públicos removidos** - Todos requieren autenticación
- ✅ **Simplificación:** /api/propietarios y /api/inquilinos son endpoints únicos
- ✅ **Frontend filtra:** Lógica condicional en componente (CREATE vs EDIT)
- ✅ **Mayor seguridad:** Token JWT requerido para acceder a datos
