# [API] Revocación de sesiones y rate limiting de login

> Invalidar sesiones ante cambios sensibles y limitar intentos de login.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `05` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de MFA |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** sistema, **quiero** revocar sesiones cuando cambia contraseña, rol o estado, **para** cortar acceso ante compromiso.

## 2. Contexto

Los refresh tokens actuales no se revocan de forma consistente ante cambios de seguridad.

## 3. Descripción

Implementar listado/revocación de sesiones, revocación por eventos sensibles y rate limiting de login por IP/usuario.

## 4. Objetivos

- Revocar por cambio de contraseña/rol/estado.
- Listar sesiones activas.
- Rate limit login.
- Auditar eventos.

## 5. Acceptance Criteria

- [ ] Cambiar contraseña revoca sesiones.
- [ ] Un refresh revocado falla.
- [ ] El rate limit no bloquea usuarios legítimos normales.
- [ ] El evento queda auditado.

## 6. Out of Scope

- Alertas de accesos anómalos.
- IP allowlist.
- Passkeys.

## 7. Dev Plan

1. Definir eventos de revocación.
2. Implementar servicio y endpoints.
3. Integrar rate limiter.
4. Tests de refresh y límites.

## 8. Testing

### Unit

Revocación y ventanas de rate limit.

### Integration

Cambio de rol, refresh viejo y exceso de intentos.

### Manual

Verificar cierre de sesión en otra pestaña.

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
