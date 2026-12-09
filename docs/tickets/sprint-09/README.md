# Sprint 09 — Operación — Sucursales, stock y compras

## Objetivo del sprint

Agregar ubicaciones, transferencias de stock y compras sin mezclar dominios.

## Por qué ahora

Es una expansión de producto para negocios más grandes; debe llegar después de estabilizar fiscal, billing y soporte.

## Panorama

- Sucursales y depósitos como contexto operativo.
- Stock por ubicación y transferencias atómicas.
- Órdenes de compra y recepción.
- UI de operación multi-sucursal.

## Alcance incluido

- Branches, warehouses y stock por ubicación.
- Transferencias auditables.
- Compras y costos.
- Feature hasMultipleBranches y límites.

## Fuera de alcance

- Contabilidad completa.
- Conciliación bancaria.
- Reportes avanzados.

## Dependencias

- Core POS estable
- Feature catalog

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Sucursales, depósitos, stock por ubicación y compras](09-01-db-branches-purchases.md) | `DB` | `P1` | 8 | Core POS estable |
| 02 | [[API] Sucursales, depósitos y transferencias atómicas](09-02-api-branches-transfers.md) | `API` | `P1` | 8 | Ticket DB de operaciones |
| 03 | [[API] Órdenes de compra, recepción y costos](09-03-api-purchases.md) | `API` | `P1` | 8 | Ticket DB de operaciones |
| 04 | [[POS] Sucursal activa, transferencias y compras](09-04-pos-operations-ui.md) | `POS` | `P1` | 8 | Tickets API de operaciones |

## Criterio de salida

- Stock por sucursal no se mezcla.
- Transferencia es atómica.
- Compra actualiza stock y costo.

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
