# [API] MFA TOTP obligatorio para Superadmin

> Proteger el control plane con un segundo factor.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `05` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de MFA/sesiones |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** superadmin, **quiero** activar y usar MFA TOTP, **para** evitar que una contraseña comprometida administre la plataforma.

## 2. Contexto

El Superadmin tiene acceso total y hoy depende solo de contraseña.

## 3. Descripción

Implementar enrolamiento, verificación TOTP, recovery codes y bloqueo de login sin MFA para Superadmin.

## 4. Objetivos

- Enrolamiento y confirmación.
- Verificación en login.
- Recovery codes.
- Bloqueo temporal por intentos.

## 5. Acceptance Criteria

- [ ] Superadmin sin MFA no completa login.
- [ ] Código inválido no revela información.
- [ ] Recovery code funciona una vez.
- [ ] El setup queda auditado.

## 6. Out of Scope

- SMS/email OTP.
- Passkeys.
- MFA para todos los usuarios.

## 7. Dev Plan

1. Definir flujo de enrolamiento.
2. Implementar verificación TOTP.
3. Agregar recovery codes y rate limiting.
4. Tests de códigos válidos/inválidos.

## 8. Testing

### Unit

TOTP, recovery codes y ventanas de tiempo.

### Integration

Login con MFA, sin MFA, código inválido y replay.

### Manual

Probar con app autenticadora.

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
