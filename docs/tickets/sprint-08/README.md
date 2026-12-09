# Sprint 08 — Onboarding self-service y aprobación

## Objetivo del sprint

Permitir registro público, estado de solicitud, aprobación y checklist de alta.

## Por qué ahora

Con billing y seguridad listos, el crecimiento puede dejar de depender de altas manuales.

## Panorama

- Solicitud de alta separada de la creación real del negocio.
- Verificación de email y estado público.
- Bandeja de aprobación en Superadmin.
- Checklist de onboarding para el negocio aprobado.

## Alcance incluido

- SignupApplication.
- Registro público y verificación.
- Aprobar/rechazar/pedir información.
- Checklist inicial.

## Fuera de alcance

- Marketplace de planes.
- Demo interactiva completa.
- Pago online si billing aún no está listo.

## Dependencias

- Sprints 03–06
- Portal de presentación

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Modelo de solicitud de alta y verificación](08-01-db-signup-application.md) | `DB` | `P0` | 5 | Sprints 03–06 |
| 02 | [[API] Registro público, verificación y estado](08-02-api-public-signup.md) | `API` | `P0` | 8 | Ticket DB de signup |
| 03 | [[PANEL] Bandeja de aprobación de solicitudes](08-03-panel-signup-approval.md) | `PANEL` | `P0` | 8 | Ticket API de signup |
| 04 | [[POS] Portal de planes, registro y checklist](08-04-pos-signup-portal-checklist.md) | `POS` | `P1` | 8 | Tickets API y panel de signup |

## Criterio de salida

- Aprobar crea negocio y admin atómicamente.
- Rechazar no crea datos activos.
- El negocio aprobado ve checklist.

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
