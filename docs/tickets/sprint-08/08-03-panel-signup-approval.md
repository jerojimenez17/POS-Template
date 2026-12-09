# [PANEL] Bandeja de aprobación de solicitudes

> Revisar solicitudes y crear negocios solo al aprobar.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `08` |
| Epic | Onboarding self-service |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de signup |
| PRD | [prd-onboarding-self-service.md](../../next-steps/prd-onboarding-self-service.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** aprobar, rechazar o pedir información, **para** controlar altas y evitar cuentas no verificadas.

## 2. Contexto

No existe bandeja de solicitudes ni flujo de revisión.

## 3. Descripción

Agregar bandeja con datos de negocio/admin/plan/pago y acciones atómicas de aprobación.

## 4. Objetivos

- Listado y filtros.
- Detalle de solicitud.
- Aprobar/rechazar/pedir info.
- Notas internas.

## 5. Acceptance Criteria

- [ ] Aprobar crea negocio y admin atómicamente.
- [ ] Rechazar no crea datos activos.
- [ ] La acción queda auditada.
- [ ] La UI refleja el nuevo estado.

## 6. Out of Scope

- Pago online si no está listo.
- Portal marketing.
- Checklist.

## 7. Dev Plan

1. Definir contrato.
2. Implementar bandeja y detalle.
3. Conectar acciones.
4. Tests de atomicidad.

## 8. Testing

### Unit

Formatters y estados.

### Integration

Aprobar, rechazar y pedir info.

### Manual

Verificar negocio creado solo al aprobar.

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
