# [POS] Mi plan, consumo e historial de pagos

> Dar al negocio visibilidad de su plan y ciclo comercial.

| Campo | Valor |
|---|---|
| Tipo | `POS` |
| Sprint | `04` |
| Epic | Billing y suscripciones |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de suscripción y pagos |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** administrador del negocio, **quiero** ver mi plan, vencimiento, consumo y pagos, **para** saber cuándo renovar y qué incluye mi plan.

## 2. Contexto

El negocio no tiene una vista comercial unificada; los límites y pagos están en lugares distintos.

## 3. Descripción

Agregar pantalla Mi plan con plan actual, límites, uso, próximo vencimiento, historial y acciones permitidas.

## 4. Objetivos

- Mostrar plan y vencimiento.
- Mostrar uso.
- Mostrar pagos.
- Ocultar acciones no permitidas.

## 5. Acceptance Criteria

- [ ] La información coincide con API.
- [ ] Un negocio suspendido ve estado y acción de contacto.
- [ ] No se exponen datos de otros negocios.
- [ ] La vista es responsive.

## 6. Out of Scope

- Checkout si no está habilitado.
- Prorrateo.
- Cambio de plan libre.

## 7. Dev Plan

1. Definir contrato de Mi plan.
2. Implementar página y componentes.
3. Conectar acciones permitidas.
4. Tests de estados.

## 8. Testing

### Unit

Formatters de fechas, dinero y uso.

### Integration

Render de ACTIVE, PAST_DUE y SUSPENDED.

### Manual

Validar con negocio de prueba.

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
