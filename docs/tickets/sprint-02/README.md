# Sprint 02 — ARCA — Certificados, salud y operación

## Objetivo del sprint

Hacer visible y accionable el estado de certificados, conectividad y errores fiscales.

## Por qué ahora

La reconciliación sola no evita que un certificado vencido o una caída de ARCA bloqueen a los negocios sin aviso.

## Panorama

- Convertir el estado fiscal en una vista operativa para soporte.
- Detectar certificados vencidos o próximos a vencer.
- Reducir la incertidumbre del cajero con mensajes seguros y acciones claras.
- Permitir diagnóstico y reintento asistido desde Superadmin.

## Alcance incluido

- Health fiscal por negocio.
- Monitoreo de certificados y vencimientos.
- Errores agrupados y última emisión.
- Mensajes fiscales seguros en POS.

## Fuera de alcance

- Libro IVA completo.
- Multi-CUIT.
- Cambios en reglas impositivas.

## Dependencias

- Sprint 01

## Tickets

| # | Historia | Tipo | Prioridad | Pts | Depende de |
|---|---|---|---|---|---|
| 01 | [[API] Salud fiscal y diagnóstico WSAA/WSFEv1](02-01-api-fiscal-health-diagnostics.md) | `API` | `P0` | 8 | Sprints 01 y ticket DB fiscal |
| 02 | [[API] Monitoreo de certificados y alertas de vencimiento](02-02-api-fiscal-cert-alerts.md) | `API` | `P0` | 5 | Ticket API de salud fiscal |
| 03 | [[PANEL] Certificados y errores ARCA accionables](02-03-panel-arca-operations.md) | `PANEL` | `P1` | 5 | Tickets API de salud y certificados |
| 04 | [[POS] Mensajes fiscales seguros y reintento asistido](02-04-pos-fiscal-error-ux.md) | `POS` | `P1` | 5 | Ticket API de reconciliación |

## Criterio de salida

- Certificado vencido bloquea emisión con mensaje claro.
- Superadmin ve certificados por vencer y errores agrupados.
- El cajero entiende si puede reintentar sin duplicar.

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
