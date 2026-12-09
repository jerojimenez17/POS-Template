# [DB] Modelo de solicitud de alta y verificación

> Persistir solicitudes de alta antes de crear un negocio real.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `08` |
| Epic | Onboarding self-service |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Sprints 03–06 |
| PRD | [prd-onboarding-self-service.md](../../next-steps/prd-onboarding-self-service.md) |

## 1. Historia de usuario

**Como** equipo de plataforma, **quiero** separar solicitud, verificación y aprobación, **para** evitar negocios incompletos o no aprobados.

## 2. Contexto

El alta actual crea negocio/admin directamente y no contempla revisión.

## 3. Descripción

Crear `SignupApplication` con estado, plan, pago, token de verificación y metadata de revisión.

## 4. Objetivos

- Estados PENDING/APPROVED/REJECTED/NEEDS_INFO.
- Token de verificación.
- Relación con plan y pagos.
- Auditoría.

## 5. Acceptance Criteria

- [ ] Migración up/down.
- [ ] No se crea negocio al registrar.
- [ ] El token de verificación expira.
- [ ] La solicitud conserva historial.

## 6. Out of Scope

- Portal de marketing.
- Demo interactiva.
- Checkout.

## 7. Dev Plan

1. Crear tabla y enums.
2. Agregar índices/constraints.
3. Definir token y expiración.
4. Tests de estados.

## 8. Testing

### Unit

Modelo y transiciones.

### Integration

Crear solicitud y verificar email.

### Manual

Verificar que no se crea negocio.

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
