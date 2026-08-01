# Schema.prisma - Mapeo Completo (Schema "dev")

## Resumen Ejecutivo
Schema PostgreSQL completamente reconstruido desde código como "única fuente de verdad". Todos los campos validados contra:
- Frontend forms (Usuarios.tsx, Departamentos.tsx, etc.)
- Backend controllers (user.controller.ts, inquilinos.controller.ts, etc.)
- Seed files (seed.ts, seed-usuarios.ts, seed-estados.ts)

**Timestamp Normalizado**: Todos usan `Timestamp(6)` para consistencia
**Schema Destino**: `dev` en PostgreSQL
**Relaciones**: Todas validadas contra código de controllers

---

## Modelos Principales

### 1. **USUARIOS** (usuarios)
Gestión de usuarios del sistema con roles y auditoría

| Campo | Tipo | Restricción | Notas |
|-------|------|-------------|-------|
| id | BigInt | PK, autoincrement | - |
| nombre | VarChar(100) | NOT NULL | Máximo 100 caracteres |
| email | VarChar(150) | UNIQUE, NOT NULL | Identificador único |
| password_hash | VarChar(255) | NOT NULL | bcrypt hash de contraseña |
| rol_id | BigInt | FK opcional | Relaciona con `roles` |
| activo | Boolean | DEFAULT true | Auditoría de estado |
| creado_en | Timestamp(6) | DEFAULT now() | Auditoría de creación |
| actualizado_en | Timestamp(6) | DEFAULT now() | Auditoría de actualización |

**Relaciones de Salida**:
- `contratos[]` - Creador de contratos
- `departamentos[]` - Creador de departamentos
- `inquilinos_creado_por[]` - Inquilinos que creó
- `inquilinos_usuario_id?` - Vinculación única de usuario
- `pagos[]` - Pagos que creó
- `propietarios_creado_por[]` - Propietarios que creó
- `propietarios_usuario_id?` - Vinculación única de usuario
- `roles?` - Role asignado

**Validaciones en Código**:
- Contraseña: 6-30 caracteres, uppercase + lowercase + digit + special
- Email: formato regex validado
- Activo: controla acceso al sistema

---

### 2. **PROPIETARIOS** (propietarios)
Dueños de propiedades con datos personales

| Campo | Tipo | Restricción | Notas |
|-------|------|-------------|-------|
| id | BigInt | PK, autoincrement | - |
| nombre | VarChar(150) | NOT NULL | Máximo 150 caracteres |
| dni | VarChar(20) | NULLABLE | Documento de identidad |
| telefono | VarChar(50) | NULLABLE | Contacto |
| correo | VarChar(150) | NULLABLE | Email secundario |
| activo | Boolean | DEFAULT true | Auditoría de estado |
| usuario_id | BigInt | UNIQUE, FK opcional | Vinculación 1-a-1 con usuario |
| creado_por | BigInt | FK opcional | Usuario que lo creó |
| creado_en | Timestamp(6) | DEFAULT now() | Auditoría |
| actualizado_en | Timestamp(6) | DEFAULT now() | Auditoría |

**Relaciones de Salida**:
- `departamentos[]` - Propiedades que posee
- `inquilinos[]` - Inquilinos vinculados
- `contratos[]` - Contratos que posee
- `pagos[]` - Pagos registrados
- `usuarios?` - Usuario vinculado (relación 1-a-1)
- `usuarios_creado_por?` - Quién lo creó

**Validaciones**:
- usuario_id: UNIQUE (máximo un propietario por usuario)
- Creado_por: FK a usuarios.id

---

### 3. **INQUILINOS** (inquilinos)
Arrendatarios con datos personales y auditoría

| Campo | Tipo | Restricción | Notas |
|-------|------|-------------|-------|
| id | BigInt | PK, autoincrement | - |
| nombre | VarChar(120) | NOT NULL | - |
| apellido | VarChar(120) | NULLABLE | - |
| dni | VarChar(20) | UNIQUE | Documento único |
| telefono | VarChar(20) | NULLABLE | - |
| correo | VarChar(120) | UNIQUE, NULLABLE | Email único |
| direccion | VarChar(255) | NULLABLE | Dirección actual |
| activo | Boolean | DEFAULT true | Auditoría |
| usuario_id | BigInt | UNIQUE, FK opcional | Vinculación 1-a-1 con usuario |
| propietario_id | BigInt | FK opcional | Propietario que lo vinculó |
| creado_por | BigInt | FK opcional | Quién lo creó |
| creado_en | Timestamp(6) | DEFAULT now() | - |
| actualizado_en | Timestamp(6) | DEFAULT now() | - |

**Índices**: activo, creado_por

**Validaciones**:
- dni: UNIQUE
- correo: UNIQUE
- usuario_id: UNIQUE (máximo un inquilino por usuario)

---

### 4. **DEPARTAMENTOS** (departamentos)
Propiedades/unidades residenciales

| Campo | Tipo | Restricción | Notas |
|-------|------|-------------|-------|
| id | BigInt | PK, autoincrement | - |
| nombre | VarChar(120) | NOT NULL | Identificador legible |
| direccion | VarChar(255) | NULLABLE | Dirección física |
| descripcion | TEXT | NULLABLE | Detalles del departamento |
| precio_mensual | Decimal(12,2) | DEFAULT 0 | Precio de alquiler |
| estado_id | Int | FK | Estados: disponible, ocupado, mantenimiento |
| activo | Boolean | DEFAULT true | Auditoría de estado |
| propietario_id | BigInt | FK opcional | Propietario asociado |
| creado_por | BigInt | FK opcional | Quién lo creó |
| creado_en | Timestamp(6) | DEFAULT now() | - |
| actualizado_en | Timestamp(6) | DEFAULT now() | - |

**Índices**: activo+estado_id, creado_por, estado_id, propietario_id

**Relaciones**:
- `estados_departamento` - Estado actual
- `contratos[]` - Contratos activos
- `propietarios?` - Propietario
- `usuarios?` - Creador

---

### 5. **CONTRATOS** (contratos)
Acuerdos de arrendamiento entre inquilino y departamento

| Campo | Tipo | Restricción | Notas |
|-------|------|-------------|-------|
| id | BigInt | PK, autoincrement | - |
| departamento_id | BigInt | FK NOT NULL | Vivienda arrendada |
| inquilino_id | BigInt | FK NOT NULL | Inquilino |
| fecha_inicio | Date | NOT NULL | Inicio del contrato |
| fecha_fin | Date | NULLABLE | Fin (NULL = indefinido) |
| monto_mensual | Decimal(12,2) | NOT NULL | Renta mensual |
| dia_vencimiento | Int | DEFAULT 5 | Día del mes para pago |
| estado_id | Int | FK NOT NULL | Estados: activo, vencido, finalizado |
| activo | Boolean | DEFAULT true | Auditoría |
| propietario_id | BigInt | FK opcional | Propietario (denormalizado) |
| creado_por | BigInt | FK opcional | Quién lo creó |
| creado_en | Timestamp(6) | DEFAULT now() | - |
| actualizado_en | Timestamp(6) | DEFAULT now() | - |

**Índices**: activo, creado_por, departamento_id, estado_id, inquilino_id, propietario_id

**Validaciones**:
- fecha_fin puede ser NULL (contrato indefinido)
- dia_vencimiento: default 5 (día 5 de cada mes)

---

### 6. **PAGOS** (pagos)
Registros de pagos mensuales con comprobantes

| Campo | Tipo | Restricción | Notas |
|-------|------|-------------|-------|
| id | BigInt | PK, autoincrement | - |
| contrato_id | BigInt | FK CASCADE | Contrato relacionado |
| periodo | Date | NOT NULL | Mes del pago (YYYY-MM-01) |
| monto_esperado | Decimal(12,2) | NOT NULL | Monto contractual |
| monto_pagado | Decimal(12,2) | DEFAULT 0 | Monto efectivamente pagado |
| metodo | VarChar(50) | NULLABLE | Forma de pago (efectivo, transferencia, etc.) |
| estado_id | Int | FK | Estados: pendiente, pagado, atrasado |
| tipo_pago_id | Int | FK opcional | Tipo de pago (alquiler, mantenimiento, etc.) |
| fecha_pago | Timestamp(6) | NULLABLE | Fecha de efectivización |
| comprobante_pago | VarChar(255) | NULLABLE | Ruta relativa uploads/comprobantes/... |
| recibo_pago | VarChar(255) | NULLABLE | Ruta relativa uploads/recibos/... |
| notas | TEXT | NULLABLE | Comentarios |
| creado_por | BigInt | FK opcional | Quién registró el pago |
| propietario_id | BigInt | FK opcional | Propietario (denormalizado) |
| creado_en | Timestamp(6) | DEFAULT now() | - |
| actualizado_en | Timestamp(6) | DEFAULT now() | - |

**Restricción Única**: (contrato_id, periodo, tipo_pago_id) - Un pago por período y tipo

**Índices**: contrato_id, creado_por, estado_id, periodo DESC, propietario_id, (propietario_id + periodo DESC)

**Validaciones**:
- comprobante_pago y recibo_pago: rutas relativas sin basura
- monto_pagado: puede ser 0 o menor a monto_esperado (pago parcial)

---

## Modelos de Apoyo (Enumerados/Catálogos)

### **ESTADOS_CONTRATO** (estados_contrato)
| Campo | Tipo | Restricción |
|-------|------|-------------|
| id | Int | PK |
| nombre | VarChar(50) | UNIQUE |
| descripcion | TEXT | NULLABLE |
| color_hex | VarChar(7) | NULLABLE |
| orden | Int | DEFAULT 0 |

**Valores Esperados**: activo, vencido, finalizado, pendiente

---

### **ESTADOS_DEPARTAMENTO** (estados_departamento)
| Campo | Tipo | Restricción |
|-------|------|-------------|
| id | Int | PK |
| nombre | VarChar(50) | UNIQUE |
| descripcion | TEXT | NULLABLE |
| color_hex | VarChar(7) | NULLABLE |
| orden | Int | DEFAULT 0 |

**Valores Esperados**: disponible, ocupado, mantenimiento

---

### **ESTADOS_PAGO** (estados_pago)
| Campo | Tipo | Restricción |
|-------|------|-------------|
| id | Int | PK |
| nombre | VarChar(50) | UNIQUE |
| descripcion | TEXT | NULLABLE |
| color_hex | VarChar(7) | NULLABLE |
| orden | Int | DEFAULT 0 |
| creado_en | Timestamp(6) | DEFAULT now() |
| actualizado_en | Timestamp(6) | DEFAULT now() |

**Valores Esperados**: pendiente, pagado, atrasado

---

### **TIPOS_PAGO** (tipos_pago)
| Campo | Tipo | Restricción |
|-------|------|-------------|
| id | Int | PK |
| nombre | VarChar(100) | UNIQUE |
| descripcion | TEXT | NULLABLE |
| creado_en | Timestamp(6) | DEFAULT now() |
| actualizado_en | Timestamp(6) | DEFAULT now() |

**Valores Esperados**: Alquiler, Mantenimiento, Servicios, etc.

---

### **ROLES** (roles)
| Campo | Tipo | Restricción |
|-------|------|-------------|
| id | BigInt | PK |
| nombre | VarChar(50) | UNIQUE |
| descripcion | TEXT | NULLABLE |
| creado_en | Timestamp(6) | DEFAULT now() |
| actualizado_en | Timestamp(6) | DEFAULT now() |

**Valores Esperados**: admin, propietario, inquilino

---

## Relaciones Circulares - Análisis

### Propietarios ↔ Inquilinos
- **FK propietario_id en inquilinos**: Propietario que "administra" al inquilino
- **Relación correcta**: Propietario puede tener muchos inquilinos, pero inquilino pertenece a un propietario
- **NO causa ciclo**: Dirección uno-a-muchos clara

### Usuarios ↔ Propietarios/Inquilinos
- **FK usuario_id UNIQUE en ambas tablas**: Un usuario es EITHER propietario OR inquilino
- **Relación correcta**: Usuario → Propietario (1-a-1 opcional) Y Usuario → Inquilino (1-a-1 opcional)
- **NO causa ciclo**: Relación de vinculación de identidad, no circular

---

## Validaciones Implementadas en Controllers

### Password Strength (user.controller.ts)
```
- Longitud: 6-30 caracteres
- Uppercase: [A-Z] ✓
- Lowercase: [a-z] ✓
- Digit: [0-9] ✓
- Special: [!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?] ✓
```

### Crear Propietario
- `creado_por` tracking (quién lo registró)
- `usuario_id` único (máximo 1 usuario por propietario)

### Crear Inquilino
- `dni` único
- `correo` único
- `usuario_id` único
- `creado_por` y `propietario_id` tracking

### Crear Pago
- `comprobante_pago` y `recibo_pago`: rutas relativas
- Multer: máximo 5MB por archivo
- Validación MIME: imágenes solamente

---

## Migraciones Aplicadas

1. **20250908011352_add_inquilinos** - Creación tabla inquilinos
2. **20250908013427** - Relaciones de propietarios
3. **20260211000000** - Auditoría y campos estado_id
4. **20260214000000** - Índices de performance

---

## Próximos Pasos

1. ✅ Schema.prisma reconstruido en schema "dev"
2. ⏳ Ejecutar: `prisma migrate resolve --rolled-back 20260214000000 (si aplica)
3. ⏳ Ejecutar: `prisma generate` para regenerar cliente
4. ⏳ Ejecutar seeds en orden: seed-estados.ts → seed-usuarios.ts → seed.ts

