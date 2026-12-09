# [PANEL] Certificados y errores ARCA accionables

> Dar a soporte una vista de certificados por vencer, errores agrupados y última emisión.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `02` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de salud y certificados |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver certificados y errores ARCA agrupados, **para** priorizar negocios con riesgo fiscal.

## 2. Contexto

El semáforo inicial no explica la causa ni permite priorizar vencimientos.

## 3. Descripción

Agregar tab de ARCA en detalle de negocio con certificado, errores agrupados, intentos y acciones de diagnóstico/reconciliación.

## 4. Objetivos

- Mostrar certificado, vencimiento y fingerprint.
- Agrupar errores por código.
- Mostrar última emisión y últimos intentos.
- Permitir diagnóstico y reconciliación.

## 5. Acceptance Criteria

- [ ] La vista no expone secretos.
- [ ] Los errores agrupados coinciden con API.
- [ ] Las acciones de soporte quedan auditadas.
- [ ] La información carga sin bloquear el resto del detalle.

## 6. Out of Scope

- Edición de certificados.
- Descarga de PEM.
- Monitoreo externo.

## 7. Dev Plan

1. Agregar tab y cards de ARCA.
2. Conectar health, certs y eventos.
3. Agregar acciones con confirmación.
4. Manejar estados vacíos y errores.

## 8. Testing

### Unit

Formatters de fechas, días restantes y badges.

### Integration

Render de certificado válido, por vencer y vencido.

### Manual

Probar acciones desde un negocio de homologación.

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
