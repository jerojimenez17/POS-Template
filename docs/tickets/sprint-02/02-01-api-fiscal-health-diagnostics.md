# [API] Salud fiscal y diagnóstico WSAA/WSFEv1

> Exponer salud fiscal y diagnóstico de conectividad para negocio y Superadmin.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `02` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P0` |
| Estimación | `8 pts` |
| Estado | Backlog |
| Dependencias | Sprints 01 y ticket DB fiscal |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** operador de soporte, **quiero** diagnosticar conectividad y estado fiscal por negocio, **para** resolver incidentes sin acceso manual a servidores.

## 2. Contexto

El estado fiscal de un negocio requiere revisar intentos, certificados y conectividad. No hay endpoint consolidado.

## 3. Descripción

Implementar `/fiscal/health`, `/admin/businesses/{id}/fiscal-health` y diagnóstico controlado de WSAA/WSFEv1 con timeouts y errores seguros.

## 4. Objetivos

- Agregar health por negocio.
- Incluir último intento, último error y certificado.
- Agregar diagnóstico bajo demanda.
- Ocultar secretos y trazas internas.

## 5. Acceptance Criteria

- [ ] Health responde con estados claros.
- [ ] Diagnóstico diferencia WSAA de WSFEv1.
- [ ] Los errores se agrupan por código seguro.
- [ ] Solo Superadmin ejecuta diagnóstico.

## 6. Out of Scope

- Monitoreo continuo externo.
- Auto-remediación.
- Edición de certificados.

## 7. Dev Plan

1. Definir contrato de health.
2. Implementar consultas agregadas.
3. Agregar diagnóstico con timeout.
4. Tests de respuestas y seguridad.

## 8. Testing

### Unit

Cálculo de estado y sanitización de errores.

### Integration

Health con y sin emisiones, diagnóstico OK y timeout.

### Manual

Ejecutar diagnóstico en homologación.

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
