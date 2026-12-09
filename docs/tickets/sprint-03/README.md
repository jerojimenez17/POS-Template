# Sprint 03 — Billing — Modelo y operación manual

## Objetivo del sprint

Modelar precios, suscripciones, pagos y eventos, y permitir operación manual desde Superadmin.

## Por qué ahora

El estado de pago actual es manual y no representa un ciclo de suscripción. Primero debe existir el modelo y la operación básica.

## Panorama

- Separar plan comercial de precio y de suscripción del negocio.
- Registrar pagos manuales y extender períodos.
- Auditar cada cambio de suscripción.
- Dar al Superadmin una vista clara de quién está al día.

## Alcance incluido

- PlanPrice, Subscription, SubscriptionPayment y BillingEvent.
- CRUD de precios por plan.
- Suscripción por negocio.
- Pago manual y activación.

## Fuera de alcance

- Mercado Pago.
- Dunning automático.
- Prorrateo complejo.

## Dependencias

- Planes y entitlements normalizados

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Modelo de precios, suscripciones, pagos y eventos](03-01-db-billing-core.md) | `DB` | `P0` | 8 | Planes y entitlements normalizados |
| 02 | [[API] Precios y suscripciones desde Superadmin](03-02-api-admin-subscriptions.md) | `API` | `P0` | 8 | Ticket DB de billing core |
| 03 | [[API] Pagos manuales y activación de suscripción](03-03-api-manual-payments.md) | `API` | `P0` | 8 | Ticket API de suscripciones |
| 04 | [[PANEL] Lista y detalle de suscripciones](03-04-panel-subscription-admin.md) | `PANEL` | `P0` | 5 | Tickets API de suscripciones y pagos |

## Criterio de salida

- Un pago manual extiende el período.
- Un negocio tiene una suscripción consultable.
- Todo cambio queda auditado.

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
