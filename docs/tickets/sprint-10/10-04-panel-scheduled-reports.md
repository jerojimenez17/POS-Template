# [PANEL] Reportes programados y feature flags de analítica

> Administrar programación y disponibilidad de analítica.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `10` |
| Epic | Analítica |
| Prioridad | `P2` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API y POS de reportes |
| PRD | [prd-operations-and-analytics.md](../../next-steps/prd-operations-and-analytics.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** programar reportes y controlar features de analítica, **para** vender y operar reportes avanzados.

## 2. Contexto

No hay programación ni control comercial de reportes.

## 3. Descripción

Agregar configuración de reportes programados, destinatarios, frecuencia y flags por plan.

## 4. Objetivos

- Programar frecuencia.
- Destinatarios.
- Habilitar/deshabilitar por plan.
- Auditoría.

## 5. Acceptance Criteria

- [ ] Un reporte programado queda en cola.
- [ ] El flag controla acceso.
- [ ] No se envía a tenants sin permiso.
- [ ] Cambios auditados.

## 6. Out of Scope

- Envío real por email si no hay proveedor.
- BI externo.
- Recomendaciones IA.

## 7. Dev Plan

1. Definir modelo/contrato.
2. Implementar configuración.
3. Conectar flags.
4. Tests de permisos.

## 8. Testing

### Unit

Validación de frecuencia/destinatarios.

### Integration

Programación y flag por plan.

### Manual

Verificar bloqueo sin feature.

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
