# [API] Máquina de estados, gracia y suspensión

> Automatizar el ciclo de vida de la suscripción y el acceso del negocio.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `04` |
| Epic | Billing y suscripciones |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Sprint 03 |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** sistema, **quiero** aplicar trial, vencimiento, gracia y suspensión, **para** evitar acceso premium impago.

## 2. Contexto

Sin state machine, cada cambio de estado queda a criterio manual y los entitlements pueden quedar inconsistentes.

## 3. Descripción

Implementar transiciones de suscripción, job de evaluación y actualización atómica de account_status/entitlements_version.

## 4. Objetivos

- Trial, ACTIVE, PAST_DUE, SUSPENDED, CANCELLED.
- Gracia configurable.
- Reactivación por pago.
- Auditoría de cada transición.

## 5. Acceptance Criteria

- [ ] Un trial vencido sin pago bloquea premium.
- [ ] La suspensión no borra datos.
- [ ] Un pago reactiva y extiende.
- [ ] Las transiciones inválidas fallan.

## 6. Out of Scope

- Prorrateo complejo.
- Multi-moneda.
- Facturación fiscal SaaS.

## 7. Dev Plan

1. Definir máquina de estados.
2. Implementar servicio y job.
3. Integrar con entitlements.
4. Tests de fechas y transiciones.

## 8. Testing

### Unit

Transiciones y cálculo de gracia.

### Integration

Trial vencido, gracia, suspensión y reactivación.

### Manual

Simular fechas y verificar acceso.

## 9. Dev Evidence

> Completar al cerrar la tarea. No borrar este bloque.

- **PR / commit:**
- **Migración aplicada:**
- **Tests ejecutados:**
- **Evidencia funcional:** captura, request o enlace.
- **Riesgos / pendientes:**
- **Notas para QA:**

## 10. Definition of Done

- [ ] Acceptance criteria cumplidos.
- [ ] Tests agregados y pasando.
- [ ] Migración verificada si aplica.
- [ ] Documentación o contrato actualizado.
- [ ] Evidencia registrada.
- [ ] Sin secretos ni datos de otros tenants expuestos.
