# PRD — Onboarding self-service y aprobación

## 1. Objetivo

Permitir que un cliente conozca el producto, se registre, elija un plan, pague y use el SaaS, con aprobación del Superadmin.

Este PRD queda **diferido** hasta definir el portal de presentación, demos y flujo comercial.

## 2. Dependencias

- Portal de presentación.
- Demo o trial controlado.
- Billing/suscripciones.
- Aprobación de cuentas.
- Verificación de email.
- Onboarding de negocio y ARCA.
- Política de datos y términos.

## 3. Flujo objetivo

```text
Visitante
  → landing/portal
  → demo o registro
  → verificación de email
  → elección de plan
  → pago o trial
  → solicitud pendiente de aprobación
  → Superadmin revisa
  → aprueba/rechaza
  → negocio activo
  → onboarding guiado
```

## 4. Reglas

- El registro no activa el negocio automáticamente si requiere aprobación.
- El Superadmin puede aprobar, rechazar o pedir información.
- Un negocio pendiente no accede a funciones de producción.
- El trial se inicia al aprobar o al pagar, según decisión comercial.
- El pago no reemplaza la aprobación si el negocio requiere revisión.
- El alta crea negocio + admin + suscripción.
- Si el pago falla, no se activa.
- Los datos de demo no se mezclan con datos reales.
- Todo alta/baja/aprobación se audita.

## 5. Modelo de solicitud

```text
SignupApplication
  id
  business_name
  business_slug
  admin_name
  admin_email
  plan_id
  status              PENDING | APPROVED | REJECTED | NEEDS_INFO
  payment_status
  submitted_at
  reviewed_by
  reviewed_at
  notes
```

## 6. UI

### Portal

- Presentación por plan.
- Comparativa de features.
- Demo interactiva o video.
- CTA “Crear cuenta”.
- Formulario de negocio y administrador.
- Selección de plan.
- Pago/trial.
- Estado de solicitud.

### Superadmin

- Bandeja de solicitudes.
- Datos de negocio/admin.
- Plan elegido.
- Estado de pago.
- Aprobar/rechazar/pedir información.
- Notas internas.
- Auditoría.

### Negocio aprobado

- Checklist:
  - datos del negocio;
  - invitar usuarios;
  - cargar productos;
  - configurar caja;
  - configurar ARCA;
  - primera venta.

## 7. API

- `POST /api/v1/public/signup`
- `GET /api/v1/public/plans`
- `POST /api/v1/public/signup/{token}/verify-email`
- `POST /api/v1/public/signup/{token}/checkout`
- `GET /api/v1/public/signup/{token}/status`
- `GET /api/v1/admin/signup-applications`
- `POST /api/v1/admin/signup-applications/{id}/approve`
- `POST /api/v1/admin/signup-applications/{id}/reject`
- `POST /api/v1/admin/signup-applications/{id}/request-info`

## 8. Criterios de aceptación

- Un visitante puede registrarse y quedar pendiente.
- El Superadmin ve la solicitud con plan y pago.
- Aprobar crea negocio y admin de forma atómica.
- Rechazar no crea datos activos.
- Un pago fallido no activa el negocio.
- El trial comienza según la regla definida.
- El negocio aprobado ve el checklist de onboarding.
- Todo el flujo está auditado.

## 9. Historias sugeridas

- Como visitante, quiero ver planes y una demo antes de registrarme.
- Como visitante, quiero registrarme y ver el estado de mi solicitud.
- Como superadmin, quiero aprobar o rechazar solicitudes.
- Como superadmin, quiero ver el pago asociado a una solicitud.
- Como negocio aprobado, quiero un checklist para empezar.
- Como sistema, quiero crear negocio y admin solo al aprobar.

## 10. Fases

1. Portal de presentación y demo.
2. Registro y verificación de email.
3. Bandeja de aprobación.
4. Pago/trial conectado a billing.
5. Checklist de onboarding.
