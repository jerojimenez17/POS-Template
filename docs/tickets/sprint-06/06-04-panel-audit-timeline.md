# [PANEL] Timeline de accesos y cambios sensibles

> Hacer visible la actividad sensible para operación y auditoría.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `06` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de auditoría |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver un timeline de accesos y cambios por negocio, **para** entender qué pasó y quién lo hizo.

## 2. Contexto

La auditoría no es navegable y solo se consulta como lista técnica.

## 3. Descripción

Agregar timeline en detalle de negocio y filtros por tipo/actor/fecha, con enlaces a request ID.

## 4. Objetivos

- Timeline por negocio.
- Filtros básicos.
- Detalle before/after sanitizado.
- Enlace a logs.

## 5. Acceptance Criteria

- [ ] El timeline respeta tenant.
- [ ] Los eventos se ordenan por fecha.
- [ ] No muestra secretos.
- [ ] Los filtros no rompen paginación.

## 6. Out of Scope

- Exportación de auditoría.
- SIEM.
- Alertas automáticas.

## 7. Dev Plan

1. Definir contrato de timeline.
2. Implementar componente y filtros.
3. Conectar request ID.
4. Tests de render.

## 8. Testing

### Unit

Formatters y sanitización de metadata.

### Integration

Render de eventos de distintos tipos.

### Manual

Verificar un cambio real en staging.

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
