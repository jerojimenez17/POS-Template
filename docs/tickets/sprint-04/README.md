# Sprint 04 — Billing — Ciclo automático y Mercado Pago

## Objetivo del sprint

Automatizar gracia, suspensión, renovación y checkout/webhook de Mercado Pago.

## Por qué ahora

Con el modelo base y pagos manuales, el siguiente cuello es operar cientos de negocios sin perseguir vencimientos a mano.

## Panorama

- Máquina de estados de suscripción.
- Dunning interno y suspensión automática.
- Webhook idempotente de Mercado Pago.
- Vista del negocio “Mi plan” y dashboard MRR.

## Alcance incluido

- State machine TRIAL/ACTIVE/PAST_DUE/SUSPENDED/CANCELLED.
- Gracia y suspensión.
- Webhook de pago.
- Dashboard MRR y morosos.
- Mi plan para negocio.

## Fuera de alcance

- Multi-moneda.
- Cupones complejos.
- Facturación fiscal de la suscripción.

## Dependencias

- Sprint 03
- Credenciales Mercado Pago

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[API] Máquina de estados, gracia y suspensión](04-01-api-subscription-lifecycle.md) | `API` | `P0` | 8 | Sprint 03 |
| 02 | [[API] Webhook idempotente de Mercado Pago](04-02-api-mercadopago-webhook.md) | `API` | `P0` | 8 | Ticket API de lifecycle |
| 03 | [[PANEL] Dashboard MRR, vencimientos y morosos](04-03-panel-billing-dashboard.md) | `PANEL` | `P1` | 5 | Tickets API de lifecycle y webhook |
| 04 | [[POS] Mi plan, consumo e historial de pagos](04-04-pos-my-plan.md) | `POS` | `P1` | 5 | Tickets API de suscripción y pagos |

## Criterio de salida

- Webhook duplicado no duplica pago.
- Pago confirmado reactiva acceso.
- Superadmin ve MRR y vencimientos.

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
