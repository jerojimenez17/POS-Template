# [API] Pagos manuales y activación de suscripción

> Registrar pagos manuales que extiendan el período y reactiven el acceso.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `03` |
| Epic | Billing y suscripciones |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de suscripciones |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** registrar un pago manual, **para** desbloquear un negocio sin esperar integración automática.

## 2. Contexto

El pago manual actual no representa períodos ni estados de suscripción.

## 3. Descripción

Agregar registro de pagos manuales, cálculo de período, transición a ACTIVE y evento de billing en una transacción.

## 4. Objetivos

- Registrar pago y período.
- Extender current_period_end.
- Reactivar si estaba PAST_DUE/SUSPENDED.
- Ser idempotente por referencia.

## 5. Acceptance Criteria

- [ ] Un pago confirmado extiende el período.
- [ ] Un pago duplicado no duplica el período.
- [ ] La activación es atómica con entitlements.
- [ ] Todo pago queda auditado.

## 6. Out of Scope

- Reembolsos.
- Conciliación bancaria.
- Mercado Pago.

## 7. Dev Plan

1. Definir schema de pago.
2. Implementar servicio transaccional.
3. Actualizar suscripción y auditar.
4. Tests de idempotencia y reactivación.

## 8. Testing

### Unit

Cálculo de nuevo período y estados.

### Integration

Pago inicial, renovación y pago duplicado.

### Manual

Registrar pago y verificar acceso del negocio.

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
