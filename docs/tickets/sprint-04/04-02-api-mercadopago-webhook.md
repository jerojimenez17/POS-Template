# [API] Webhook idempotente de Mercado Pago

> Procesar pagos online sin duplicar suscripciones ni períodos.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `04` |
| Epic | Billing y suscripciones |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de lifecycle |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** negocio, **quiero** pagar o renovar mi suscripción online, **para** mantener el servicio activo sin intervención manual.

## 2. Contexto

Mercado Pago puede reintentar webhooks y el frontend no es confiable para confirmar pagos.

## 3. Descripción

Implementar checkout/webhook con validación de firma, idempotencia por provider_payment_id y conciliación de suscripción.

## 4. Objetivos

- Validar firma.
- Idempotencia por provider_payment_id.
- No confiar en redirect.
- Registrar eventos fallidos.

## 5. Acceptance Criteria

- [ ] Webhook duplicado no duplica pago.
- [ ] Pago aprobado activa suscripción.
- [ ] Pago rechazado no activa.
- [ ] Firma inválida devuelve error seguro.

## 6. Out of Scope

- Suscripciones automáticas de MP.
- Reembolsos.
- Multi-proveedor.

## 7. Dev Plan

1. Definir contrato de webhook.
2. Implementar validación e idempotencia.
3. Conectar con lifecycle.
4. Tests de replay y firma.

## 8. Testing

### Unit

Parser de eventos y deduplicación.

### Integration

Webhook aprobado, rechazado y duplicado.

### Manual

Probar con sandbox o mock firmado.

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
