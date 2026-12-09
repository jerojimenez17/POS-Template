# [POS] Mensajes fiscales seguros y reintento asistido

> Explicar al cajero qué pasó con la factura y qué acción segura puede tomar.

| Campo | Valor |
|---|---|
| Tipo | `POS` |
| Sprint | `02` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de reconciliación |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** cajero, **quiero** entender si una factura se emitió o quedó pendiente, **para** no duplicar ventas ni perder comprobantes.

## 2. Contexto

Ante un error fiscal, el cajero no sabe si reintentar la venta o esperar. El mensaje actual no distingue rechazo de estado desconocido.

## 3. Descripción

Mapear estados fiscales a mensajes claros en POS, deshabilitar reintentos inseguros y ofrecer consulta/reconciliación cuando corresponda.

## 4. Objetivos

- Distinguir rechazo, timeout y pendiente.
- Evitar doble click de emisión.
- Mostrar acción segura según estado.
- Registrar el request ID visible para soporte.

## 5. Acceptance Criteria

- [ ] Un timeout no invita a reemitir.
- [ ] Un rechazo muestra causa segura.
- [ ] Un pendiente permite consultar estado.
- [ ] El mensaje no incluye datos sensibles.

## 6. Out of Scope

- Reintento automático desde POS.
- Edición de datos fiscales.
- Soporte en vivo.

## 7. Dev Plan

1. Definir mapa estado → mensaje.
2. Integrar componente de error fiscal.
3. Bloquear acciones inseguras.
4. Agregar tests de estados.

## 8. Testing

### Unit

Mapa de mensajes y visibilidad de acciones.

### Integration

Render de error por cada estado fiscal.

### Manual

Simular timeout y verificar instrucción al cajero.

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
