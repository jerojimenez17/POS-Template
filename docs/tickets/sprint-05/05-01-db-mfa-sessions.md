# [DB] Campos MFA, recovery codes y sesiones

> Persistir factores MFA, códigos de recuperación y sesiones revocables.

| Campo | Valor |
|---|---|
| Tipo | `DB` |
| Sprint | `05` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Auth actual |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** equipo de seguridad, **quiero** tener estado persistente de MFA y sesiones, **para** poder revocar accesos y auditar autenticación.

## 2. Contexto

El sistema actual no tiene MFA ni un modelo explícito de sesiones para revocar.

## 3. Descripción

Agregar tablas/campos para secreto TOTP cifrado, recovery codes hasheados, sesiones y metadata de login.

## 4. Objetivos

- Secreto TOTP cifrado.
- Recovery codes de un solo uso.
- Sesiones con expiración y revocación.
- Índices por usuario/estado.

## 5. Acceptance Criteria

- [ ] Migración up/down.
- [ ] No se guardan secretos en texto plano.
- [ ] Una sesión revocada no puede refrescar.
- [ ] Recovery code se invalida al usarse.

## 6. Out of Scope

- Passkeys.
- SSO empresarial.
- Roles granulares.

## 7. Dev Plan

1. Crear migración.
2. Agregar modelos y constraints.
3. Definir hashing/cifrado.
4. Tests de unicidad y revocación.

## 8. Testing

### Unit

Modelos, hashing y estados.

### Integration

Crear/revocar sesión y recovery code.

### Manual

Verificar que secretos no aparecen en logs.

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
