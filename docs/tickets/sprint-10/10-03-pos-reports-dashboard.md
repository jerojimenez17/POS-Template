# [POS] Dashboard de reportes con filtros y exportación

> Hacer usable la analítica avanzada para el negocio.

| Campo | Valor |
|---|---|
| Tipo | `POS` |
| Sprint | `10` |
| Epic | Analítica |
| Prioridad | `P2` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de reportes |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** dueño, **quiero** explorar reportes con filtros y exportar, **para** entender el negocio sin planillas manuales.

## 2. Contexto

No hay UI de reportes avanzados.

## 3. Descripción

Agregar dashboard de reportes con filtros, gráficos/tablas y exportación controlada por plan.

## 4. Objetivos

- Filtros por fecha/sucursal.
- Tablas/gráficos.
- Exportación.
- Estados vacíos.

## 5. Acceptance Criteria

- [ ] Los filtros actualizan resultados.
- [ ] La exportación respeta filtros.
- [ ] Sin feature muestra bloqueo claro.
- [ ] La UI es responsive.

## 6. Out of Scope

- Reportes programados.
- BI externo.
- Tiempo real.

## 7. Dev Plan

1. Diseñar layout.
2. Implementar filtros y tablas.
3. Conectar export.
4. Tests de render.

## 8. Testing

### Unit

Formatters y filtros.

### Integration

Render de reportes y export.

### Manual

Validar totales contra API.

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
