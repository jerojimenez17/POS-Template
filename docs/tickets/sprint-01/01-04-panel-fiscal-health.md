# [PANEL] Semáforo fiscal por negocio

> Mostrar el estado fiscal de cada negocio en una vista accionable.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `01` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de emisión y reconciliación |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver el estado fiscal de cada negocio y su última emisión, **para** priorizar soporte sin revisar logs.

## 2. Contexto

Soporte no tiene una vista consolidada y depende de errores reportados por el cliente.

## 3. Descripción

Agregar una columna o tab de estado fiscal en negocios con estados OK/ATENCIÓN/CRÍTICO, última emisión, último error seguro y acción de reconciliación.

## 4. Objetivos

- Mostrar estado fiscal y última emisión.
- Permitir navegar al detalle del negocio.
- No mostrar certificados ni claves.
- Refrescar después de reconciliar.

## 5. Acceptance Criteria

- [ ] Un negocio con error reciente aparece como ATENCIÓN/CRÍTICO.
- [ ] La vista no filtra secretos.
- [ ] La acción de reconciliar está disponible para superadmin.
- [ ] Los estados coinciden con API.

## 6. Out of Scope

- Diagnóstico WSAA/WSFEv1 completo.
- Alertas de certificados.
- Edición de datos fiscales.

## 7. Dev Plan

1. Definir contrato de health fiscal.
2. Implementar tabla/cards y estados visuales.
3. Conectar acción de reconciliación.
4. Agregar estados vacíos y errores.

## 8. Testing

### Unit

Mapeo de estados a badges y helpers de formato.

### Integration

Render con estados OK, UNKNOWN y error.

### Manual

Verificar con un negocio de homologación.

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
