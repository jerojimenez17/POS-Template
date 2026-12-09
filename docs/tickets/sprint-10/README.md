# Sprint 10 — Analítica y reportes avanzados

## Objetivo del sprint

Entregar reportes de margen, rotación, ABC, aging y exportaciones controladas por plan.

## Por qué ahora

La analítica tiene valor cuando la operación multi-sucursal y los datos base son confiables.

## Panorama

- Modelo de lectura y snapshots para reportes.
- Reportes avanzados con filtros.
- Exportación segura por tenant.
- Reportes programados y feature flags.

## Alcance incluido

- Reportes de margen, rotación, ABC y aging.
- Export CSV/Excel/PDF.
- Reportes programados.
- Feature hasAdvancedReports.

## Fuera de alcance

- IA predictiva.
- Benchmark entre tenants.
- Data warehouse externo.

## Dependencias

- Sprint 09
- Uso y límites

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Snapshots e índices para reportes](10-01-db-reporting-snapshots.md) | `DB` | `P2` | 5 | Sprint 09 |
| 02 | [[API] Reportes de margen, rotación, ABC y aging](10-02-api-advanced-reports.md) | `API` | `P2` | 8 | Ticket DB de reporting |
| 03 | [[POS] Dashboard de reportes con filtros y exportación](10-03-pos-reports-dashboard.md) | `POS` | `P2` | 8 | Ticket API de reportes |
| 04 | [[PANEL] Reportes programados y feature flags de analítica](10-04-panel-scheduled-reports.md) | `PANEL` | `P2` | 5 | Tickets API y POS de reportes |

## Criterio de salida

- Reportes respetan tenant y sucursal.
- Exportación no filtra datos.
- Reportes avanzados se gatean por plan.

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
