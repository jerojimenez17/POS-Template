# [DB] Alertas, notas internas y support flags

> Persistir señales operativas y acciones de soporte.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `07` |
| Epic | Observabilidad, soporte y salud de clientes |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Sprints 01–06 |
| PRD | [prd-observability-support.md](../../next-steps/prd-observability-support.md) |

## 1. Historia de usuario

**Como** equipo de soporte, **quiero** registrar alertas, notas y flags por negocio, **para** dar seguimiento sin depender de memoria o chats.

## 2. Contexto

Las alertas actuales se calculan en vivo y no tienen estado, dueño ni historial. Las notas/flags no existen.

## 3. Descripción

Crear modelos de alerta, nota y flag con severidad, estado, tenant, causa y auditoría.

## 4. Objetivos

- Estados abierta/reconocida/resuelta.
- Notas internas.
- Flags con expiración.
- Índices por tenant/estado.

## 5. Acceptance Criteria

- [ ] Migración up/down.
- [ ] Una alerta puede reconocerse/resolverse.
- [ ] Notas y flags quedan auditados.
- [ ] No se exponen datos a otros tenants.

## 6. Out of Scope

- Tickets para clientes.
- Pager/on-call.
- SIEM.

## 7. Dev Plan

1. Crear tablas y enums.
2. Agregar modelos y constraints.
3. Definir retención.
4. Tests de estados.

## 8. Testing

### Unit

Modelos y transiciones.

### Integration

Crear/reconocer/resolver alerta y nota.

### Manual

Verificar aislamiento por tenant.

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
