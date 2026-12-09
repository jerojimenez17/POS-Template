# [API] Precios y suscripciones desde Superadmin

> Administrar precios y suscripciones por negocio desde API.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `03` |
| Epic | Billing y suscripciones |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de billing core |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** gestionar precios y suscripción de cada negocio, **para** operar el ciclo comercial sin tocar base de datos.

## 2. Contexto

No existen endpoints de precios ni suscripción. El plan se asigna, pero no hay contrato comercial.

## 3. Descripción

Implementar CRUD de precios por plan y endpoints admin de suscripción para consultar, crear, actualizar y cancelar.

## 4. Objetivos

- CRUD de precios.
- Consulta y asignación de suscripción.
- Validar plan/precio activo.
- Auditar cambios.

## 5. Acceptance Criteria

- [ ] Un plan puede tener precio mensual y anual.
- [ ] No se asignan precios inactivos.
- [ ] La suscripción refleja plan y período.
- [ ] Los endpoints validan Superadmin.

## 6. Out of Scope

- Checkout online.
- Prorrateo.
- Dunning.

## 7. Dev Plan

1. Definir schemas.
2. Implementar repositorio/servicio.
3. Agregar endpoints y auditoría.
4. Tests de permisos y validaciones.

## 8. Testing

### Unit

Validación de intervalos y períodos.

### Integration

CRUD de precios y asignación de suscripción.

### Manual

Probar desde panel contra staging.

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
