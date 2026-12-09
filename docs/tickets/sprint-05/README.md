# Sprint 05 — Seguridad — MFA y sesiones

## Objetivo del sprint

Proteger el control plane con MFA y control explícito de sesiones.

## Por qué ahora

El Superadmin administra todos los tenants. Una cuenta comprometida afecta a toda la plataforma.

## Panorama

- MFA TOTP y códigos de recuperación.
- Revocación de sesiones por cambio sensible.
- Rate limiting de login.
- Centro de seguridad para administrar MFA y sesiones.

## Alcance incluido

- MFA obligatorio para Superadmin y opcional para ADMIN.
- Recovery codes.
- Listado y revocación de sesiones.
- Bloqueo temporal por intentos fallidos.

## Fuera de alcance

- Roles granulares por módulo.
- RLS.
- Alertas de accesos anómalos avanzadas.

## Dependencias

- Auth actual

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Campos MFA, recovery codes y sesiones](05-01-db-mfa-sessions.md) | `DB` | `P0` | 5 | Auth actual |
| 02 | [[API] MFA TOTP obligatorio para Superadmin](05-02-api-mfa-totp.md) | `API` | `P0` | 8 | Ticket DB de MFA/sesiones |
| 03 | [[API] Revocación de sesiones y rate limiting de login](05-03-api-session-revocation.md) | `API` | `P0` | 5 | Ticket API de MFA |
| 04 | [[PANEL] Gestión de MFA y sesiones activas](05-04-panel-security-center.md) | `PANEL` | `P1` | 5 | Tickets API de MFA y sesiones |

## Criterio de salida

- Superadmin no puede operar sin MFA.
- Cambiar contraseña/rol revoca sesiones.
- Login tiene rate limiting y auditoría.

## Riesgos y supuestos

- El equipo puede revisar contratos de API antes de implementar frontend.
- Las tareas de panel y POS consumen contratos ya definidos por API.
- Si una dependencia externa no está disponible, se mockea para no bloquear el sprint.
- Los tickets de base de datos deben incluir migración reversible y plan de rollback.

## Cómo trabajar este sprint

1. Refinar contratos entre DB/API antes de empezar UI.
2. Implementar primero la historia que desbloquea a las demás.
3. Mantener acceptance criteria como checklist de PR.
4. Completar `Dev Evidence` en cada ticket al cerrar.
5. Revisar el criterio de salida antes de pasar al siguiente sprint.
