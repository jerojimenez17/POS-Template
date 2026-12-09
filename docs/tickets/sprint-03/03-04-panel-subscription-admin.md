# [PANEL] Lista y detalle de suscripciones

> Ver y operar suscripciones desde el control plane.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `03` |
| Epic | Billing y suscripciones |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de suscripciones y pagos |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver estado, vencimiento y pagos de cada negocio, **para** saber quién está al día y actuar rápido.

## 2. Contexto

No hay una vista comercial del negocio; el plan y los pagos están dispersos.

## 3. Descripción

Agregar tabla de suscripciones y tab de suscripción en detalle con pagos, eventos y acciones de pago/activación/cancelación.

## 4. Objetivos

- Tabla con negocio, plan, estado y vencimiento.
- Detalle con pagos y eventos.
- Acción de registrar pago.
- Acción de suspender/reactivar.

## 5. Acceptance Criteria

- [ ] La tabla coincide con API.
- [ ] Las acciones piden confirmación.
- [ ] Los errores se muestran sin perder contexto.
- [ ] Todo cambio se refleja al refrescar.

## 6. Out of Scope

- Edición de precios desde esta vista.
- MRR dashboard.
- Checkout.

## 7. Dev Plan

1. Definir columnas y filtros.
2. Implementar tabla y tab.
3. Conectar acciones y formularios.
4. Agregar estados vacíos y tests de render.

## 8. Testing

### Unit

Formatters de estado y fecha.

### Integration

Render de estados TRIAL/ACTIVE/PAST_DUE/SUSPENDED.

### Manual

Registrar pago y verificar refresh.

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
