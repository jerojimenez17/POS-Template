# Sprint 01 — ARCA — Núcleo de emisión confiable

## Objetivo del sprint

Persistir intenciones e intentos fiscales y hacer que la emisión sea idempotente y reconciliable.

## Por qué ahora

Una falla fiscal bloquea la venta. Antes de agregar panel o alertas, la API debe dejar de perder el estado cuando ARCA responde de forma incierta.

## Panorama

- Modelar `FiscalIssuance` y `FiscalAttempt` como fuente de verdad del ciclo fiscal.
- Separar la intención de emisión del request HTTP a ARCA.
- Reconciliar por CAE/número cuando el transporte falla.
- Dar al Superadmin una primera vista de semáforo fiscal.

## Alcance incluido

- Estados PENDING/AUTHORIZED/REJECTED/UNKNOWN/RECONCILED.
- Idempotencia de emisión.
- Reconciliación manual y automática básica.
- Semáforo fiscal por negocio.

## Fuera de alcance

- Alertas de certificados por vencer.
- Diagnóstico profundo WSAA/WSFEv1.
- Facturación SaaS de la suscripción.

## Dependencias

- PRD de planes/features cerrado
- Acceso a ARCA homologación

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[DB] Modelo de emisión fiscal y intentos](01-01-db-fiscal-issuance-model.md) | `DB` | `P0` | 5 | Ninguna |
| 02 | [[API] Emisión fiscal idempotente con estados](01-02-api-idempotent-fiscal-issuance.md) | `API` | `P0` | 8 | Ticket DB de Sprint 01 |
| 03 | [[API] Reconciliación fiscal por CAE y número](01-03-api-fiscal-reconciliation.md) | `API` | `P0` | 8 | Ticket API de emisión idempotente |
| 04 | [[PANEL] Semáforo fiscal por negocio](01-04-panel-fiscal-health.md) | `PANEL` | `P0` | 5 | Tickets API de emisión y reconciliación |

## Criterio de salida

- Un timeout no crea dos comprobantes.
- Un comprobante UNKNOWN puede reconciliarse.
- El estado fiscal queda auditado.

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
