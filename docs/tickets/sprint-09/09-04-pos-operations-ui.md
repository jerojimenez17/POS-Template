# [POS] Sucursal activa, transferencias y compras

> Permitir operar sucursales y compras desde la web POS.

| Campo | Valor |
|---|---|
| Tipo | `POS` |
| Sprint | `09` |
| Epic | Operación avanzada |
| Prioridad | `P1` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de operaciones |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** administrador, **quiero** elegir sucursal, transferir stock y registrar compras, **para** gestionar varias ubicaciones sin planillas externas.

## 2. Contexto

No hay UI de sucursales, transferencias ni compras.

## 3. Descripción

Agregar selector de sucursal activa, pantallas de transferencia y compras con validaciones.

## 4. Objetivos

- Selector de sucursal.
- Formulario de transferencia.
- Orden/recepción de compra.
- Estados y errores.

## 5. Acceptance Criteria

- [ ] La sucursal activa se refleja en stock.
- [ ] No se puede transferir stock insuficiente.
- [ ] La compra muestra totales.
- [ ] La UI respeta límites/permisos.

## 6. Out of Scope

- Reportes.
- Conciliación.
- Compras automáticas.

## 7. Dev Plan

1. Diseñar flujo.
2. Implementar selector y pantallas.
3. Conectar validaciones.
4. Tests de componentes.

## 8. Testing

### Unit

Validaciones y formatters.

### Integration

Transferencia y compra desde UI.

### Manual

Probar con dos sucursales.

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
