# [DB] Snapshots e índices para reportes

> Preparar datos de lectura para reportes sin golpear operación.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `10` |
| Epic | Analítica |
| Prioridad | `P2` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Sprint 09 |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** equipo de datos, **quiero** tener snapshots e índices de reportes, **para** consultar analítica sin degradar ventas.

## 2. Contexto

Los reportes actuales consultan tablas operativas y no hay modelos de lectura.

## 3. Descripción

Agregar índices y snapshots para margen, rotación, ABC, aging y ventas por dimensión.

## 4. Objetivos

- Índices por fecha/sucursal.
- Snapshots diarios/mensuales.
- Estrategia de refresh.
- Retención.

## 5. Acceptance Criteria

- [ ] Reportes críticos usan snapshots/índices.
- [ ] No se duplican datos entre tenants.
- [ ] Refresh es idempotente.
- [ ] Migración reversible.

## 6. Out of Scope

- Data warehouse externo.
- IA predictiva.
- Benchmark entre tenants.

## 7. Dev Plan

1. Identificar queries pesadas.
2. Diseñar snapshots.
3. Crear índices.
4. Tests de refresh.

## 8. Testing

### Unit

Cálculo de agregados.

### Integration

Refresh y consulta por tenant.

### Manual

Comparar snapshot vs operación.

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
