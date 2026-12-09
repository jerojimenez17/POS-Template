# [DB] Modelo de emisión fiscal y intentos

> Persistir intenciones e intentos fiscales para que la emisión sea recuperable.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `01` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Ninguna |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** equipo fiscal, **quiero** persistir cada intención e intento de emisión, **para** poder reconciliar y auditar sin duplicar comprobantes.

## 2. Contexto

Hoy la emisión llama a ARCA y guarda el resultado en el pedido. Si el transporte falla, el estado real queda ambiguo y no hay historial de intentos.

## 3. Descripción

Crear las tablas `FiscalIssuance` y `FiscalAttempt` con estados, idempotencia y datos de comprobante. La intención debe existir antes de llamar a ARCA.

## 4. Objetivos

- Definir enums de estado y tipo de comprobante.
- Agregar índices por negocio, estado y fecha.
- Garantizar unicidad por business_id + idempotency_key.
- No persistir secretos ni payloads sensibles.

## 5. Acceptance Criteria

- [ ] Existe migración up/down y se aplica en base limpia.
- [ ] `FiscalIssuance` guarda negocio, estado, punto de venta, tipo, número, CAE y total.
- [ ] `FiscalAttempt` guarda número de intento, resultado y error seguro.
- [ ] Un mismo idempotency_key no crea dos intenciones para el mismo negocio.

## 6. Out of Scope

- Cambiar reglas impositivas.
- Multi-CUIT.
- Facturación fiscal de la suscripción SaaS.

## 7. Dev Plan

1. Crear migración con tablas, enums e índices.
2. Agregar modelos SQLAlchemy y relaciones.
3. Documentar campos obligatorios y estados.
4. Agregar test de migración/constraints.

## 8. Testing

### Unit

Validar enums, defaults y constraints de unicidad.

### Integration

Aplicar migración en base limpia y con datos existentes.

### Manual

Verificar que no se exponen columnas sensibles en API.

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
