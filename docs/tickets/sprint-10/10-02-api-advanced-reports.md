# [API] Reportes de margen, rotación, ABC y aging

> Entregar reportes avanzados con filtros y aislamiento.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `10` |
| Epic | Analítica |
| Prioridad | `P2` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de reporting |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** dueño, **quiero** ver margen, rotación, ABC y aging, **para** tomar decisiones con datos confiables.

## 2. Contexto

Los reportes actuales son básicos y no cubren analítica avanzada.

## 3. Descripción

Implementar endpoints de reportes con filtros, paginación, gates por feature y exportación segura.

## 4. Objetivos

- Margen por producto/categoría.
- Rotación.
- ABC productos/clientes.
- Aging y cash flow.

## 5. Acceptance Criteria

- [ ] Reportes respetan tenant/sucursal.
- [ ] Se gatean por hasAdvancedReports.
- [ ] Exportación no filtra datos.
- [ ] Filtros inválidos devuelven 422.

## 6. Out of Scope

- Reportes programados.
- Gráficos complejos.
- Data warehouse.

## 7. Dev Plan

1. Definir contratos y filtros.
2. Implementar queries.
3. Agregar gates y export.
4. Tests de aislamiento.

## 8. Testing

### Unit

Cálculos y filtros.

### Integration

Reportes con dos tenants y sucursales.

### Manual

Comparar totales con operación.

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
