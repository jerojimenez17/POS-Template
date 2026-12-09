# [API] Reconciliación fiscal por CAE y número

> Recuperar el estado real de un comprobante incierto.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `01` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de emisión idempotente |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** operador fiscal, **quiero** reconciliar un comprobante desconocido por CAE o número, **para** recuperar autorizaciones sin volver a emitir.

## 2. Contexto

Un estado UNKNOWN necesita una operación explícita que consulte ARCA y actualice la intención sin asumir resultados.

## 3. Descripción

Agregar `POST /fiscal/issuances/{id}/reconcile` y la consulta FECompConsultar. Si existe CAE, actualizar a RECONCILED/AUTHORIZED; si no, mantener UNKNOWN y auditar.

## 4. Objetivos

- Consultar por punto de venta, tipo y número.
- Actualizar estado solo con evidencia de ARCA.
- Registrar resultado de reconciliación.
- No permitir marcar AUTHORIZED sin CAE.

## 5. Acceptance Criteria

- [ ] Un CAE existente recupera el comprobante.
- [ ] Un comprobante inexistente permanece UNKNOWN.
- [ ] La reconciliación es idempotente.
- [ ] La acción queda auditada con actor y request ID.

## 6. Out of Scope

- Reconciliación masiva.
- Job automático programado.
- Reversión fiscal.

## 7. Dev Plan

1. Implementar cliente de consulta fiscal.
2. Agregar endpoint y servicio de reconciliación.
3. Definir transiciones válidas.
4. Tests con respuestas autorizada, inexistente y error.

## 8. Testing

### Unit

Máquina de estados y parseo de respuestas.

### Integration

Mock de consulta con CAE, sin CAE y error de transporte.

### Manual

Reconciliar una emisión UNKNOWN en homologación.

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
