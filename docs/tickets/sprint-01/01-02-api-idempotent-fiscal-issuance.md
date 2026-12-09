# [API] Emisión fiscal idempotente con estados

> Emitir comprobantes sin duplicados ante timeouts o reintentos.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `01` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de Sprint 01 |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** negocio, **quiero** emitir una factura de forma segura aunque ARCA tarde o falle, **para** no duplicar comprobantes ni perder ventas.

## 2. Contexto

El flujo actual asume que ARCA responde. Un timeout puede dejar una factura creada sin que el sistema lo sepa.

## 3. Descripción

Implementar `POST /fiscal/invoices` con idempotencia, máquina de estados y snapshot fiscal autorizado. Los errores de transporte pasan a UNKNOWN; nunca a rechazo automático.

## 4. Objetivos

- Crear intención antes de invocar ARCA.
- Consultar último comprobante antes de emitir.
- Guardar CAE, vencimiento, número y snapshot autorizado.
- Registrar cada intento y auditar transiciones.

## 5. Acceptance Criteria

- [ ] Un timeout no genera doble comprobante.
- [ ] Un error de transporte deja estado UNKNOWN, no REJECTED.
- [ ] Un CAE autorizado se persiste con snapshot fiscal.
- [ ] La respuesta es estable ante reintento con la misma idempotency key.

## 6. Out of Scope

- Consulta automática avanzada de comprobantes.
- Reintentos programados en background.
- Interfaz de operador.

## 7. Dev Plan

1. Definir contrato request/response y estados.
2. Implementar servicio de emisión y transacciones.
3. Integrar WSAA/WSFEv1 existentes.
4. Agregar tests de timeout y reintento idempotente.

## 8. Testing

### Unit

Estados, idempotencia y snapshot con mocks de ARCA.

### Integration

Timeout simulado, reintento y doble request concurrente.

### Manual

Emitir en homologación y verificar un único comprobante.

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
