# Sprint 07 — Observabilidad y soporte

## Objetivo del sprint

Dar al Superadmin una vista accionable de salud por negocio: uso, pagos, ARCA, errores y soporte.

## Por qué ahora

Billing, seguridad y ARCA generan señales dispersas. Soporte necesita una sola pantalla para priorizar.

## Panorama

- Alertas persistentes con severidad y estado.
- Notas internas y feature flags de soporte.
- Overview de salud y tabs por negocio.
- Enlaces a logs/trazas con request ID.

## Alcance incluido

- Modelo de alertas, notas y flags.
- Overview de salud.
- Detalle por negocio.
- Reconocer/resolver alertas.

## Fuera de alcance

- Error tracking externo completo.
- Pager/on-call.
- Portal de tickets para clientes.

## Dependencias

- Sprints 01–06
- Uso de límites ya implementado

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Alertas, notas internas y support flags](07-01-db-alerts-notes-flags.md) | `DB` | `P0` | 5 | Sprints 01–06 |
| 02 | [[API] Overview de salud y alertas por tenant](07-02-api-observability-overview.md) | `API` | `P0` | 8 | Ticket DB de alertas |
| 03 | [[PANEL] Dashboard de salud y tabs por negocio](07-03-panel-health-dashboard.md) | `PANEL` | `P0` | 8 | Ticket API de observability |

## Criterio de salida

- Un negocio en riesgo se identifica en una pantalla.
- Cada alerta enlaza al detalle.
- Notas y flags quedan auditados.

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
