# [PANEL] Gestión de MFA y sesiones activas

> Dar al Superadmin control visible de su seguridad.

| Campo | Valor |
|---|---|
| Tipo | `PANEL` |
| Sprint | `05` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P1` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Tickets API de MFA y sesiones |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** ver y administrar MFA y sesiones activas, **para** detectar y cortar accesos no reconocidos.

## 2. Contexto

No hay UI para enrolar MFA ni revisar sesiones.

## 3. Descripción

Agregar pantalla de seguridad con estado MFA, recovery codes, sesiones y revocación.

## 4. Objetivos

- Enrolar MFA.
- Mostrar recovery codes una vez.
- Listar sesiones.
- Revocar sesión.

## 5. Acceptance Criteria

- [ ] El flujo no expone secretos después del enrolamiento.
- [ ] Revocar una sesión la quita de la lista.
- [ ] La UI maneja errores de código.
- [ ] Los cambios quedan auditados.

## 6. Out of Scope

- Passkeys.
- Políticas por rol.
- Alertas de anomalías.

## 7. Dev Plan

1. Definir pantalla y estados.
2. Implementar enrolamiento y sesiones.
3. Agregar confirmaciones.
4. Tests de render y flujos.

## 8. Testing

### Unit

Formatters y validaciones de formulario.

### Integration

Enrolar, revocar y listar sesiones.

### Manual

Probar con una cuenta de staging.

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
