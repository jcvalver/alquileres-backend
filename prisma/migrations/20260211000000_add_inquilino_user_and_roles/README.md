# 20260211000000_add_inquilino_user_and_roles

This migration was created manually because Prisma detected drift in the local development database.

It introduces:
- `Role` enum (`admin`, `propietario`, `inquilino`)
- `usuarios.rol` changed from `VARCHAR(30)` to `Role`
- `inquilinos.usuario_id` nullable, UNIQUE, FK to `usuarios(id)`

Apply using `prisma migrate deploy` in production.
