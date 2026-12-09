# [API] Auditoría enriquecida con request, IP y user agent

> Permitir reconstruir acciones sensibles con contexto técnico.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `06` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Auth y modelo de auditoría actual |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** auditor, **quiero** ver actor, tenant, request ID, IP y user agent en cambios sensibles, **para** investigar incidentes con evidencia.

## 2. Contexto

La auditoría actual guarda actor/acción, pero falta contexto de request y acceso.

## 3. Descripción

Ampliar eventos auditados y metadata para login, MFA, roles, planes, pagos, ARCA, soporte y exportaciones.

## 4. Objetivos

- Agregar request_id/IP/UA cuando aplique.
- Cubrir eventos sensibles.
- Evitar secretos.
- Mantener retención.

## 5. Acceptance Criteria

- [ ] Un cambio sensible tiene actor y tenant.
- [ ] El request ID permite cruzar logs.
- [ ] No se guardan tokens/secretos.
- [ ] La consulta de auditoría filtra por tenant.

## 6. Out of Scope

- SIEM externo.
- Alertas de anomalías.
- Retención legal avanzada.

## 7. Dev Plan

1. Definir esquema de metadata.
2. Instrumentar eventos críticos.
3. Agregar consultas.
4. Tests de sanitización.

## 8. Testing

### Unit

Serialización de metadata segura.

### Integration

Evento de login, pago y cambio de plan.

### Manual

Cruzar un request ID con logs.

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
