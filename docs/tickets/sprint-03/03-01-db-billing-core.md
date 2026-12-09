# [DB] Modelo de precios, suscripciones, pagos y eventos

> Persistir el ciclo comercial de suscripción separado de la facturación ARCA.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `03` |
| Epic | Billing y suscripciones |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Planes y entitlements normalizados |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** equipo de plataforma, **quiero** tener un modelo de suscripción y pagos, **para** cobrar y suspender sin depender de campos manuales.

## 2. Contexto

Hoy el estado de pago vive en el negocio y no existe historial de suscripción ni precios por intervalo.

## 3. Descripción

Crear `PlanPrice`, `Subscription`, `SubscriptionPayment` y `BillingEvent` con constraints, índices y auditoría.

## 4. Objetivos

- Soportar monthly/yearly.
- Un negocio con una suscripción activa/trial.
- Pago con provider manual/mercadopago.
- Eventos de cambio de estado.

## 5. Acceptance Criteria

- [ ] Migración up/down aplica en base limpia.
- [ ] No se permiten dos suscripciones activas por negocio.
- [ ] Los pagos referencian suscripción y período.
- [ ] Los eventos guardan before/after.

## 6. Out of Scope

- Facturación fiscal SaaS.
- Multi-moneda.
- Cupones.

## 7. Dev Plan

1. Crear tablas y enums.
2. Agregar constraints e índices.
3. Agregar modelos y relaciones.
4. Tests de migración y unicidad.

## 8. Testing

### Unit

Constraints y relaciones de modelos.

### Integration

Crear suscripción, pago y evento; validar duplicados.

### Manual

Aplicar migración en base de staging.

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
