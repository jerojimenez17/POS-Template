# Backlog de PRDs por sprint

Este directorio convierte los PRDs de `docs/next-steps` en un backlog ejecutable de Jira/Trello. Cada sprint tiene un README con objetivos y panorama; cada historia vive en su propio archivo Markdown.

## Jira

- **Site:** [stockia.atlassian.net](https://stockia.atlassian.net)
- **Proyecto:** `STOCKIA` — Stockia
- **Board:** [SCRUM board](https://stockia.atlassian.net/jira/software/projects/STOCKIA/boards/1)
- **Backlog cargado:** 7 epics y 39 tickets.
- **Sprints:** `Sprint 01` a `Sprint 10`.
- **Labels:** solo `db`, `api`, `pos` o `panel`. Los epics no llevan labels.

## Orden de ejecución

| Sprint | Epic | Objetivo | Tickets |
|---|---|---|---:|
| [01](sprint-01/README.md) | Confiabilidad fiscal ARCA | Persistir intenciones e intentos fiscales y hacer que la emisión sea idempotente y reconciliable. | 4 |
| [02](sprint-02/README.md) | Confiabilidad fiscal ARCA | Hacer visible y accionable el estado de certificados, conectividad y errores fiscales. | 4 |
| [03](sprint-03/README.md) | Billing y suscripciones | Modelar precios, suscripciones, pagos y eventos, y permitir operación manual desde Superadmin. | 4 |
| [04](sprint-04/README.md) | Billing y suscripciones | Automatizar gracia, suspensión, renovación y checkout/webhook de Mercado Pago. | 4 |
| [05](sprint-05/README.md) | Seguridad y aislamiento multi-tenant | Proteger el control plane con MFA y control explícito de sesiones. | 4 |
| [06](sprint-06/README.md) | Seguridad y aislamiento multi-tenant | Probar y reforzar el aislamiento por tenant con RLS opcional y auditoría enriquecida. | 4 |
| [07](sprint-07/README.md) | Observabilidad, soporte y salud de clientes | Dar al Superadmin una vista accionable de salud por negocio: uso, pagos, ARCA, errores y soporte. | 3 |
| [08](sprint-08/README.md) | Onboarding self-service | Permitir registro público, estado de solicitud, aprobación y checklist de alta. | 4 |
| [09](sprint-09/README.md) | Operación avanzada | Agregar ubicaciones, transferencias de stock y compras sin mezclar dominios. | 4 |
| [10](sprint-10/README.md) | Analítica | Entregar reportes de margen, rotación, ABC, aging y exportaciones controladas por plan. | 4 |

## Convención de títulos

| Sufijo | Superficie |
|---|---|
| `[API]` | FastAPI, contratos, integraciones, jobs y tests de backend |
| `[DB]` | Modelo de datos, migraciones, índices, RLS y constraints |
| `[POS]` | Web POS, portal público y experiencia del negocio |
| `[PANEL]` | Panel de Superadmin y operación de plataforma |

## Reglas de armado

- Un ticket debe ser entregable y revisable por sí solo.
- DB y API se separan cuando el contrato o la migración son riesgosos.
- Las historias de UI dependen de un contrato API explícito.
- Cada ticket incluye `Acceptance Criteria`, `Out of Scope`, `Dev Plan`, `Testing` y `Dev Evidence`.
- El `Dev Evidence` se completa al cerrar; no se completa al crear el ticket.
- Un sprint no se cierra si sus dependencias externas quedaron simuladas sin ticket de seguimiento.

## Definition of Ready

- Historia con rol, necesidad y beneficio claros.
- Acceptance criteria verificables.
- Dependencias identificadas.
- Contrato de datos/API definido o explícitamente a definir en el ticket.
- Out of scope acordado.

## Definition of Done

- Acceptance criteria cumplidos.
- Tests unitarios/integración agregados.
- Migración reversible y verificada cuando aplica.
- Sin exposición de secretos ni datos de otros tenants.
- Evidencia registrada en el ticket.
- Documentación de API o UI actualizada cuando cambia el contrato.

## Cómo importar a Jira/Trello

1. Crear un épico por `Epic`.
2. Crear un sprint por carpeta `sprint-XX`.
3. Usar el primer `# Título` del archivo como summary.
4. Copiar el bloque de historia y acceptance criteria al issue.
5. Usar los campos de la tabla como labels, estimate y links.
6. Mantener el archivo como fuente de verdad hasta que el equipo decida migrar a Jira/Trello.
