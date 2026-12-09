# [PANEL] Dashboard de salud y tabs por negocio

> Convertir el overview en una herramienta diaria de soporte.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `07` |
| Epic | Observabilidad, soporte y salud de clientes |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de observability |
| PRD | [prd-observability-support.md](../../next-steps/prd-observability-support.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** identificar negocios en riesgo y abrir su detalle, **para** reducir tiempo de diagnóstico.

## 2. Contexto

El dashboard actual muestra métricas de plataforma, pero no salud operativa por negocio.

## 3. Descripción

Agregar cards de salud, tabla de negocios y tabs Resumen/Uso/Pagos/ARCA/Actividad/Soporte.

## 4. Objetivos

- Cards y tabla con salud.
- Filtros por estado/riesgo.
- Tabs de detalle.
- Acciones de soporte.

## 5. Acceptance Criteria

- [ ] Un negocio en riesgo se identifica en una pantalla.
- [ ] Los tabs cargan sin bloquear el resumen.
- [ ] Cada alerta enlaza al detalle.
- [ ] La UI no expone secretos.

## 6. Out of Scope

- Tiempo real.
- Notificaciones push.
- Exportación.

## 7. Dev Plan

1. Definir layout y estados.
2. Implementar cards/tabla.
3. Implementar tabs y acciones.
4. Tests de render y navegación.

## 8. Testing

### Unit

Helpers de salud, badges y filtros.

### Integration

Render con tenants sanos y críticos.

### Manual

Resolver una alerta desde UI.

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
