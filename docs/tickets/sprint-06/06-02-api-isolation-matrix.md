# [API] Matriz de aislamiento y tests de acceso cruzado

> Demostrar automáticamente que ningún endpoint de negocio filtra datos.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `06` |
| Epic | Seguridad y aislamiento multi-tenant |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Ticket DB de RLS/índices |
| PRD | [prd-security-tenant-isolation.md](../../next-steps/prd-security-tenant-isolation.md) |

## 1. Historia de usuario

**Como** QA, **quiero** probar todos los endpoints con dos tenants, **para** detectar regresiones de aislamiento antes de producción.

## 2. Contexto

Existen tests puntuales, pero no una matriz que cubra rutas de negocio y variantes de ID.

## 3. Descripción

Construir una matriz de endpoints y tests A/B que usen IDs válidos del otro tenant y esperen 403/404.

## 4. Objetivos

- Catalogar endpoints de negocio.
- Probar lectura y escritura cruzada.
- Fallar si se elimina filtro.
- Reportar cobertura.

## 5. Acceptance Criteria

- [ ] Cada endpoint de negocio tiene test A/B.
- [ ] Quitar un filtro rompe al menos un test.
- [ ] Superadmin no usa rutas de tenant.
- [ ] La matriz queda documentada.

## 6. Out of Scope

- Pentest externo.
- RLS completo.
- Roles granulares.

## 7. Dev Plan

1. Inventariar rutas.
2. Crear fixtures de dos tenants.
3. Implementar tests paramétricos.
4. Documentar gaps.

## 8. Testing

### Unit

Helpers de autenticación y fixtures.

### Integration

Suite completa de acceso cruzado.

### Manual

Revisar resultados por módulo.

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
