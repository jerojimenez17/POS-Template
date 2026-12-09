# [DB] Sucursales, depósitos, stock por ubicación y compras

> Persistir ubicaciones, stock y compras sin mezclar dominios.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `09` |
| Epic | Operación avanzada |
| Prioridad | `P1` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Core POS estable |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** equipo de operaciones, **quiero** tener stock por sucursal y compras, **para** operar negocios con más de una ubicación.

## 2. Contexto

El stock actual es único por negocio y no existe modelo de compras.

## 3. Descripción

Crear Branch, Warehouse, StockByLocation, Purchase y PurchaseItem con constraints de tenant.

## 4. Objetivos

- Sucursales y depósitos.
- Stock por ubicación.
- Compras e items.
- Índices y constraints.

## 5. Acceptance Criteria

- [ ] Migración up/down.
- [ ] Stock no se mezcla por sucursal.
- [ ] Compra e items respetan tenant.
- [ ] Transferencias referencian ubicaciones válidas.

## 6. Out of Scope

- Contabilidad completa.
- Conciliación bancaria.
- Reportes avanzados.

## 7. Dev Plan

1. Modelar entidades.
2. Agregar constraints e índices.
3. Agregar relaciones.
4. Tests de migración.

## 8. Testing

### Unit

Modelos y constraints.

### Integration

Crear stock en dos sucursales.

### Manual

Aplicar migración en staging.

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
