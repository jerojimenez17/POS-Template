# Next Steps — Índice de PRDs

Este directorio contiene los PRDs de las mejoras posteriores al roadmap de planes, features y límites.

El backlog ejecutable por sprint está en [`docs/tickets`](../tickets/README.md).

## Prioridad

| Orden | PRD | Estado | Dependencia |
|---|---|---|---|
| 1 | `prd-arca-reliability.md` | Próximo paso | Cierre del PRD principal |
| 2 | `prd-billing-subscriptions.md` | A introducir | Planes y entitlements base |
| 3 | `prd-security-tenant-isolation.md` | A introducir | Auth/tenant actual |
| 4 | `prd-observability-support.md` | A introducir | Control plane y auditoría |
| 5 | `prd-onboarding-self-service.md` | Diferido | Portal de presentación/demos |
| 6 | `prd-operations-and-analytics.md` | Futuro | Operación estable |

## Criterio de secuencia

1. **ARCA primero:** una falla fiscal bloquea la venta.
2. **Billing después:** permite cobrar sin depender de registro manual.
3. **Seguridad en paralelo:** MFA, aislamiento y auditoría no deberían esperar.
4. **Observabilidad:** necesaria para operar clientes y detectar límites/errores.
5. **Onboarding self-service:** se difiere hasta tener portal, demos y flujo de aprobación.
6. **Operación/analítica:** módulos grandes que no deben mezclarse con el core.

## Cómo convertir estos PRDs en historias

Cada PRD incluye una sección de historias sugeridas con formato:

```text
Como [rol]
quiero [acción]
para [beneficio]

Criterios de aceptación:
- ...
```

Sugerencia de organización:

- **Epic:** una iniciativa completa, por ejemplo “Billing y suscripciones”.
- **Story:** un flujo entregable, por ejemplo “Registrar pago manual”.
- **Task:** backend, frontend, migración o test asociado.
- **Bug:** comportamiento observado que no cumple el PRD.

## Herramientas gratuitas/open source

Para evaluar cuando se creen las historias:

- **Plane** — gestión de proyectos e issues, self-hosted.
- **Vikunja** — Kanban/listas simple, open source.
- **Taiga** — Scrum/Kanban open source.
- **OpenProject Community** — más pesado, buena cobertura de proyecto.
- **GitHub Projects / GitLab Issues** — práctico si el repositorio y el equipo ya viven ahí.

No hace falta decidir ahora. Los PRDs están escritos para que cada sección se convierta en un Epic y cada criterio de aceptación en un checklist.

## Backlog no priorizado

Estas ideas quedan fuera de los PRDs actuales:

- API keys y webhooks por negocio.
- Integraciones con e-commerce y contabilidad.
- WhatsApp para comprobantes/recordatorios.
- PWA/mobile y venta offline.
- IA para reportes o detección de anomalías.
- Marketplace de add-ons.
- White-label y dominio propio.
- Multi-moneda/multi-país.

Se priorizarán cuando billing, seguridad y operación estén estables.

