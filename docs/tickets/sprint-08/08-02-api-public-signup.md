# [API] Registro público, verificación y estado

> Permitir que un visitante se registre y consulte su solicitud.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `08` |
| Epic | Onboarding self-service |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de signup |
| PRD | [prd-onboarding-self-service.md](../../next-steps/prd-onboarding-self-service.md) |

## 1. Historia de usuario

**Como** visitante, **quiero** registrarme, verificar mi email y consultar el estado, **para** saber qué falta para empezar a operar.

## 2. Contexto

No hay endpoints públicos de planes, signup, verificación ni estado.

## 3. Descripción

Implementar `/public/plans`, `/public/signup`, verificación y status con rate limiting y tokens de un solo uso.

## 4. Objetivos

- Registro con plan.
- Verificación de email.
- Status público.
- Rate limiting y validaciones.

## 5. Acceptance Criteria

- [ ] Un visitante puede quedar PENDING.
- [ ] El token no se reutiliza.
- [ ] No se filtran datos de otras solicitudes.
- [ ] El status es estable tras verificar.

## 6. Out of Scope

- Checkout.
- Aprobación automática.
- Demo.

## 7. Dev Plan

1. Definir schemas y estados.
2. Implementar endpoints.
3. Agregar tokens y rate limiting.
4. Tests de privacidad.

## 8. Testing

### Unit

Validaciones y tokens.

### Integration

Registro, verificación y status.

### Manual

Probar flujo público en staging.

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
