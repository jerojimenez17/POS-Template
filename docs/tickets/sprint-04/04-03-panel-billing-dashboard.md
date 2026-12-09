# [PANEL] Dashboard MRR, vencimientos y morosos

> Dar al Superadmin una vista comercial agregada.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `04` |
| Epic | Billing y suscripciones |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de lifecycle y webhook |
| PRD | [prd-billing-subscriptions.md](../../next-steps/prd-billing-subscriptions.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver MRR, vencimientos y clientes morosos, **para** priorizar cobranza y renovaciones.

## 2. Contexto

La operación comercial crece y no alcanza con una tabla de suscripciones.

## 3. Descripción

Agregar cards y tablas de MRR estimado, pagos pendientes, próximos vencimientos y suspendidos al dashboard.

## 4. Objetivos

- MRR estimado.
- Vencimientos próximos.
- Clientes suspendidos.
- Enlaces a detalle.

## 5. Acceptance Criteria

- [ ] Los totales coinciden con suscripciones activas.
- [ ] Los vencimientos se ordenan por fecha.
- [ ] Los morosos enlazan al negocio.
- [ ] La vista carga con datos vacíos.

## 6. Out of Scope

- Contabilidad completa.
- Proyecciones financieras.
- Facturación fiscal.

## 7. Dev Plan

1. Definir métricas y queries.
2. Agregar cards/tablas.
3. Conectar links y estados vacíos.
4. Tests de formato.

## 8. Testing

### Unit

Cálculo de MRR y buckets de vencimiento.

### Integration

Dashboard con y sin suscripciones.

### Manual

Validar contra datos de staging.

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
