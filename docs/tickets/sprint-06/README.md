# Sprint 06 — Seguridad — Aislamiento, RLS y auditoría

## Objetivo del sprint

Probar y reforzar el aislamiento por tenant con RLS opcional y auditoría enriquecida.

## Por qué ahora

MFA protege el acceso, pero un bug de query sigue siendo el riesgo más caro para un SaaS multi-tenant.

## Panorama

- Matriz de endpoints y tests de acceso cruzado.
- Índices por business_id y RLS de segunda defensa.
- Auditoría con request ID, IP y user agent.
- Timeline visible para auditoría.

## Alcance incluido

- Tests automáticos A/B para rutas de negocio.
- RLS opcional y contexto de transacción.
- Auditoría enriquecida.
- Timeline de cambios sensibles.

## Fuera de alcance

- Backups/restauración completa.
- Rotación de secretos.
- Roles configurables por negocio.

## Dependencias

- Sprint 05
- Migraciones actuales

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Índices por tenant y RLS opcional](06-01-db-tenant-indexes-rls.md) | `DB` | `P0` | 8 | Sprint 05 |
| 02 | [[API] Matriz de aislamiento y tests de acceso cruzado](06-02-api-isolation-matrix.md) | `API` | `P0` | 8 | Ticket DB de RLS/índices |
| 03 | [[API] Auditoría enriquecida con request, IP y user agent](06-03-api-enriched-audit.md) | `API` | `P1` | 5 | Auth y modelo de auditoría actual |
| 04 | [[PANEL] Timeline de accesos y cambios sensibles](06-04-panel-audit-timeline.md) | `PANEL` | `P1` | 5 | Ticket API de auditoría |

## Criterio de salida

- Quitar el filtro de tenant rompe tests.
- RLS bloquea lecturas cruzadas.
- Auditoría permite reconstruir un cambio.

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
