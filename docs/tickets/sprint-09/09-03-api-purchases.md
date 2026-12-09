# [API] Órdenes de compra, recepción y costos

> Registrar compras que actualicen stock y costos.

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

**Como** comprador, **quiero** registrar orden de compra y recepción, **para** mantener inventario y costos actualizados.

## 2. Contexto

No hay flujo de compras; el stock se ajusta manualmente.

## 3. Descripción

Implementar órdenes de compra, recepción total/parcial y actualización de costo.

## 4. Objetivos

- Crear orden e items.
- Recepción.
- Actualizar stock y costo.
- Auditoría.

## 5. Acceptance Criteria

- [ ] Una compra actualiza stock y costo.
- [ ] Una recepción parcial no duplica.
- [ ] La compra no cruza tenant.
- [ ] Las cantidades negativas fallan.

## 6. Out of Scope

- Facturación de proveedor.
- Cuenta corriente proveedor.
- Reportes.

## 7. Dev Plan

1. Definir schemas.
2. Implementar orden y recepción.
3. Integrar stock/costos.
4. Tests de recepción parcial.

## 8. Testing

### Unit

Cálculos de costo y cantidades.

### Integration

Compra y recepción parcial.

### Manual

Verificar stock y costo final.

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
