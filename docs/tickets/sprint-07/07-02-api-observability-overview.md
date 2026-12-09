# [API] Overview de salud y alertas por tenant

> Entregar una vista agregada y accionable de salud.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `07` |
| Epic | Observabilidad, soporte y salud de clientes |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de alertas |
| PRD | [prd-observability-support.md](../../next-steps/prd-observability-support.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver salud, uso, pagos, ARCA y errores de todos los negocios, **para** priorizar soporte en una pantalla.

## 2. Contexto

Los datos existen en módulos distintos y no hay endpoint de overview.

## 3. Descripción

Implementar `/admin/observability/overview`, `/admin/businesses/{id}/health`, `/admin/alerts`, notas y support flags.

## 4. Objetivos

- Agregar métricas mínimas.
- Calcular estado de salud.
- Listar y actualizar alertas.
- CRUD de notas/flags.

## 5. Acceptance Criteria

- [ ] El overview responde con datos agregados.
- [ ] Cada alerta enlaza al tenant.
- [ ] El detalle coincide con usage/billing/ARCA.
- [ ] Las acciones quedan auditadas.

## 6. Out of Scope

- Error tracking externo.
- Webhooks de alertas.
- Dashboard en tiempo real.

## 7. Dev Plan

1. Definir schemas y queries.
2. Implementar overview/health.
3. Implementar alertas/notas/flags.
4. Tests de agregación y permisos.

## 8. Testing

### Unit

Cálculo de salud y severidad.

### Integration

Overview con tenants OK/atención/crítico.

### Manual

Reconocer y resolver una alerta.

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
