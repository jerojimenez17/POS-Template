# [API] Sucursales, depósitos y transferencias atómicas

> Administrar ubicaciones y mover stock de forma segura.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `09` |
| Epic | Operación avanzada |
| Prioridad | `P1` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de operaciones |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** administrador, **quiero** crear sucursales/depósitos y transferir stock, **para** mantener inventario consistente entre ubicaciones.

## 2. Contexto

No hay API de ubicaciones ni transferencias.

## 3. Descripción

Implementar CRUD de branches/warehouses y transferencias con locks y auditoría.

## 4. Objetivos

- CRUD de sucursales/depósitos.
- Transferencia atómica.
- Límites por plan.
- Auditoría.

## 5. Acceptance Criteria

- [ ] Una transferencia mueve stock una sola vez.
- [ ] No se transfiere entre tenants.
- [ ] Se aplican maxBranches/maxWarehouses.
- [ ] La operación es auditable.

## 6. Out of Scope

- Compras.
- Reportes.
- UI.

## 7. Dev Plan

1. Definir schemas.
2. Implementar CRUD.
3. Implementar transferencia transaccional.
4. Tests de concurrencia.

## 8. Testing

### Unit

Validaciones y locks.

### Integration

Transferencia concurrente y acceso cruzado.

### Manual

Mover stock entre dos depósitos.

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
