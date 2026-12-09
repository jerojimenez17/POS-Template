# PRD — Seguridad y aislamiento multi-tenant

## 1. Objetivo

Reforzar que cada negocio solo pueda acceder a sus datos, que el Superadmin no sea un usuario de negocio y que las operaciones sensibles tengan autenticación fuerte y auditoría.

## 2. Alcance

- MFA para `SUPER_ADMIN` y opcional para `ADMIN`.
- Política de contraseñas y sesiones.
- Revocación de sesiones.
- Roles/permisos más granulares.
- Rate limiting por tenant.
- Tests de aislamiento.
- RLS opcional en PostgreSQL.
- Auditoría de accesos y cambios.
- Protección de secretos y certificados.
- Alertas de accesos anómalos.

## 3. Reglas de aislamiento

- `business_id` se obtiene siempre del principal autenticado.
- Ningún endpoint de negocio acepta `business_id` desde body/query.
- Superadmin usa únicamente `/admin/*` con `business_id` explícito.
- Toda consulta de negocio incluye `WHERE business_id = principal.business_id`.
- Las tablas hijas se validan por relación con el negocio, no solo por ID.
- Un recurso de otro negocio devuelve `404` o `403` sin filtrar existencia.
- Los tests deben intentar acceso cruzado con IDs válidos de otro tenant.

## 4. Autenticación

- MFA TOTP para Superadmin.
- MFA opcional para administradores.
- Códigos de recuperación.
- Bloqueo temporal por intentos fallidos.
- Rotación de refresh tokens.
- Invalidación por cambio de contraseña/rol/estado.
- Listado y revocación de sesiones.
- Expiración de sesiones inactivas.

## 5. Autorización

Roles base actuales:

- `SUPER_ADMIN`;
- `ADMIN`;
- `USER`.

Propuesta:

- permisos granulares por módulo;
- roles de negocio configurables;
- `SUPER_ADMIN` sin tenant;
- separación entre permisos de plataforma y permisos de negocio;
- acciones de soporte auditadas;
- prohibición de que un ADMIN se asigne un rol de plataforma.

## 6. Base de datos

- RLS como segunda defensa, no como reemplazo del filtro de aplicación.
- Contexto de tenant por transacción.
- Migraciones con validación de constraints.
- Índices por `business_id`.
- Backups cifrados.
- Restauración probada.
- Rotación de claves.
- Separación de secretos de aplicación, JWT y cifrado fiscal.

## 7. Rate limiting y abuso

- Límite por IP en login.
- Límite por tenant en endpoints costosos.
- Límite de generación de reportes/exportaciones.
- Límite de uploads.
- Detección de picos anómalos.
- Idempotencia en escrituras críticas.

## 8. Auditoría

Registrar:

- login exitoso/fallido;
- MFA;
- cambios de rol/estado;
- cambios de plan/overrides;
- pagos;
- configuración ARCA;
- accesos de soporte;
- exportaciones y borrados;
- cambios de configuración del negocio.

Cada evento:

- actor;
- tenant;
- acción;
- recurso;
- antes/después;
- request ID;
- IP/user agent cuando corresponda.

## 9. Criterios de aceptación

- Un usuario de negocio A no puede leer ni modificar un recurso de B usando IDs de B.
- Un Superadmin no puede usar rutas de tenant.
- Toda ruta de negocio filtra por el tenant del token.
- MFA obligatorio para Superadmin.
- Cambiar contraseña/rol revoca sesiones activas.
- RLS impide lecturas cruzadas incluso ante un bug de query.
- Los tests de aislamiento fallan si se elimina el filtro de tenant.
- Los backups se restauran en un entorno de prueba.

## 10. Historias sugeridas

- Como Superadmin, quiero activar MFA para proteger el control plane.
- Como Superadmin, quiero ver y revocar sesiones activas.
- Como administrador, quiero gestionar roles y permisos de mi negocio.
- Como sistema, quiero rechazar cualquier request sin tenant cuando la ruta sea de negocio.
- Como QA, quiero tests automáticos de acceso cruzado entre dos negocios.
- Como operador, quiero restaurar un backup y verificar integridad.
- Como auditor, quiero consultar cambios sensibles con actor y tenant.

## 11. Fases

1. MFA Superadmin + revocación de sesiones.
2. Tests de aislamiento y matriz de endpoints.
3. Roles/permisos granulares.
4. RLS y contexto de transacción.
5. Backups/restauración y rotación de secretos.
