# [API] Monitoreo de certificados y alertas de vencimiento

> Detectar certificados vencidos o por vencer y bloquear emisión cuando corresponda.

| Campo | Valor |
|---|---|
| Tipo | `API` |
| Sprint | `02` |
| Epic | Confiabilidad fiscal ARCA |
| Prioridad | `P0` |
| Estimación | `5 pts` |
| Estado | Backlog |
| Dependencias | Ticket API de salud fiscal |
| PRD | [prd-arca-reliability.md](../../next-steps/prd-arca-reliability.md) |

## 1. Historia de usuario

**Como** negocio, **quiero** recibir avisos de certificados por vencer, **para** evitar bloqueos fiscales evitables.

## 2. Contexto

Los certificados se cifran y existen en Business, pero no hay estado de vencimiento ni alertas.

## 3. Descripción

Calcular estado de certificado, fingerprint y días restantes. Bloquear emisión con error claro si está vencido y generar alertas a 30/15/7 días.

## 4. Objetivos

- Calcular vencimiento y fingerprint sin exponer PEM.
- Bloquear emisión con certificado vencido.
- Generar alertas 30/15/7.
- Registrar último error seguro.

## 5. Acceptance Criteria

- [ ] Un certificado vencido bloquea emisión.
- [ ] La API devuelve días restantes y estado.
- [ ] Las alertas no duplican el mismo umbral.
- [ ] No se exponen claves.

## 6. Out of Scope

- Renovación automática de certificados.
- Integración con CA externa.
- Notificaciones email avanzadas.

## 7. Dev Plan

1. Agregar cálculo de vencimiento.
2. Integrar guard de emisión.
3. Crear alertas de certificado.
4. Tests de fechas límite y seguridad.

## 8. Testing

### Unit

Cálculo de estados por fecha y fingerprint.

### Integration

Certificado vencido, por vencer y válido.

### Manual

Verificar que el PEM nunca aparece en respuesta.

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
