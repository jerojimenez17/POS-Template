# [DB] Índices por tenant y RLS opcional

> Reforzar aislamiento y performance con índices y RLS de segunda defensa.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `06` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Sprint 05 |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** equipo de plataforma, **quiero** aplicar RLS y índices por business_id, **para** evitar lecturas cruzadas y consultas lentas.

## 2. Contexto

Los filtros de aplicación existen, pero RLS no y faltan índices consistentes en tablas grandes.

## 3. Descripción

Auditar tablas multi-tenant, agregar índices por business_id y políticas RLS con contexto de transacción.

## 4. Objetivos

- Definir contexto de tenant.
- Agregar índices faltantes.
- Políticas RLS en tablas críticas.
- Documentar rollback.

## 5. Acceptance Criteria

- [ ] Una sesión sin tenant no lee datos.
- [ ] Queries críticas usan índices.
- [ ] RLS no rompe Superadmin.
- [ ] Migración es reversible.

## 6. Out of Scope

- RLS en todas las tablas.
- Backups cifrados.
- Rotación de secretos.

## 7. Dev Plan

1. Inventariar tablas y consultas.
2. Crear índices.
3. Implementar contexto y policies.
4. Tests de acceso cruzado.

## 8. Testing

### Unit

Contexto de tenant y policies.

### Integration

Dos tenants con IDs válidos y lectura cruzada.

### Manual

Verificar planes de ejecución de queries críticas.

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
