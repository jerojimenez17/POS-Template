# [POS] Portal de planes, registro y checklist

> Dar una entrada self-service clara y un onboarding guiado.

| Campo | Valor |
|---|---|
| Tipo | `POS` |
| Sprint | `08` |
| Epic | Onboarding self-service |
| Prioridad | `P1` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Tickets API y panel de signup |
| PRD | [prd-onboarding-self-service.md](../../next-steps/prd-onboarding-self-service.md) |

## 1. Historia de usuario

**Como** visitante y negocio aprobado, **quiero** ver planes, registrarme y seguir un checklist, **para** empezar a operar sin asistencia manual.

## 2. Contexto

No hay portal público ni checklist de alta.

## 3. Descripción

Agregar página de planes y registro, estado de solicitud y checklist con datos, usuarios, productos, caja, ARCA y primera venta.

## 4. Objetivos

- Comparativa de planes.
- Formulario de registro.
- Estado de solicitud.
- Checklist persistente.

## 5. Acceptance Criteria

- [ ] El visitante entiende el próximo paso.
- [ ] El negocio aprobado ve checklist.
- [ ] El progreso se conserva.
- [ ] No se mezclan datos de demo.

## 6. Out of Scope

- Demo interactiva completa.
- Pago online.
- Personalización white-label.

## 7. Dev Plan

1. Diseñar flujo y páginas.
2. Implementar formulario y estado.
3. Implementar checklist.
4. Tests de navegación.

## 8. Testing

### Unit

Validaciones y mapeo de estados.

### Integration

Registro y checklist aprobado.

### Manual

Probar flujo completo en staging.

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
