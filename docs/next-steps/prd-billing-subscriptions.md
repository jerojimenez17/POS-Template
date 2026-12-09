# PRD — Billing y suscripciones

## 1. Objetivo

Convertir el estado de pago manual del negocio en un ciclo de suscripción SaaS:

- plan contratado;
- precio y periodicidad;
- trial;
- pago;
- vencimiento;
- cobro;
- suspensión;
- renovación.

El negocio debe poder operar mientras esté al día y el Superadmin debe ver el estado sin registrar pagos a mano.

## 2. Alcance

### Incluido

- Planes con precio mensual y anual.
- Trial de N días configurable.
- Estado de suscripción: `TRIAL`, `ACTIVE`, `PAST_DUE`, `SUSPENDED`, `CANCELLED`.
- Registro de pagos manuales y automáticos.
- Historial de pagos.
- Fecha de próximo vencimiento.
- Período de gracia.
- Upgrade/downgrade.
- Prorrateo básico.
- Dunning/recordatorios.
- Bloqueo o downgrade por falta de pago.
- Separación entre facturación SaaS y facturación ARCA del negocio.

### Fuera de alcance inicial

- Marketplace de add-ons.
- Multi-moneda.
- Impuestos multi-país.
- Facturación fiscal automática de la suscripción en el mismo flujo ARCA del tenant.
- Cupones complejos y comisiones de partners.

## 3. Modelo de datos

```text
PlanPrice
  id
  plan_id
  billing_interval     monthly | yearly
  amount
  currency
  is_active
  created_at
  updated_at

Subscription
  id
  business_id
  plan_id
  status
  starts_at
  trial_ends_at
  current_period_start
  current_period_end
  grace_ends_at
  cancel_at_period_end
  created_at
  updated_at

SubscriptionPayment
  id
  subscription_id
  amount
  currency
  status              pending | paid | failed | refunded
  provider            manual | mercadopago
  provider_payment_id
  paid_at
  period_start
  period_end
  reference
  notes
  created_at

BillingEvent
  id
  subscription_id
  type                trial_started | payment_recorded | payment_failed |
                      past_due | suspended | reactivated | upgraded | downgraded
  before
  after
  created_at
```

## 4. Reglas de negocio

- Un negocio tiene una suscripción activa o trial.
- Un plan gratuito puede no requerir pago.
- El trial dura el tiempo configurado y no bloquea funciones salvo que el plan lo indique.
- Al vencer el período, se aplica gracia; luego `PAST_DUE`; luego `SUSPENDED`.
- Un pago confirmado vuelve a `ACTIVE` y extiende el período.
- Upgrade/downgrade:
  - inmediato o al próximo ciclo;
  - prorrateo configurable;
  - no cambia features retroactivamente sin versión de entitlements.
- Suspender un negocio no borra datos.
- La facturación de la suscripción debe ser independiente de la emisión ARCA del negocio.
- Todo cambio de estado/pago se audita.

## 5. API

### Superadmin

- `GET /api/v1/admin/subscriptions`
- `GET /api/v1/admin/businesses/{id}/subscription`
- `POST /api/v1/admin/businesses/{id}/subscription`
- `PATCH /api/v1/admin/businesses/{id}/subscription`
- `POST /api/v1/admin/businesses/{id}/subscription/payments`
- `POST /api/v1/admin/businesses/{id}/subscription/activate`
- `POST /api/v1/admin/businesses/{id}/subscription/cancel`
- `GET /api/v1/admin/plans/{id}/prices`
- `POST /api/v1/admin/plans/{id}/prices`
- `PATCH /api/v1/admin/plans/{id}/prices/{price_id}`

### Negocio

- `GET /api/v1/businesses/me/subscription`
- `GET /api/v1/businesses/me/subscription/payments`
- `POST /api/v1/businesses/me/subscription/checkout` (si se habilita pago online)
- `POST /api/v1/businesses/me/subscription/change-plan`

### Webhooks

- `POST /api/v1/webhooks/mercadopago`
- validación de firma;
- idempotencia por `provider_payment_id`;
- actualización de suscripción y entitlements.

## 6. UI

### Superadmin

- Tabla de suscripciones: negocio, plan, estado, próximo vencimiento, último pago.
- Detalle de negocio:
  - estado de suscripción;
  - pagos;
  - historial de eventos;
  - acciones: registrar pago, extender período, suspender, reactivar.
- Dashboard:
  - MRR estimado;
  - pagos pendientes;
  - vencimientos próximos;
  - clientes suspendidos.

### Negocio

- Mi plan:
  - plan actual;
  - límites;
  - uso;
  - próximo vencimiento;
  - historial de pagos;
  - upgrade/downgrade;
  - método de pago si está disponible.

## 7. Integración Mercado Pago

Primera opción para Argentina:

- Checkout para suscripciones o pago manual;
- webhook de confirmación;
- conciliación por `provider_payment_id`;
- reintentos;
- no confiar en el redirect del frontend;
- registrar eventos fallidos.

## 8. Criterios de aceptación

- Un negocio con plan pago y trial vencido sin pago no puede acceder a funciones premium.
- Un pago confirmado reactiva el acceso y extiende el período.
- Un webhook duplicado no duplica el pago.
- Un upgrade cambia plan y entitlements de forma atómica.
- El Superadmin puede ver estado, pagos y eventos.
- Un negocio no puede modificar su suscripción a un plan no permitido.
- La facturación SaaS no usa el certificado ARCA del negocio.
- Todo cambio queda auditado.

## 9. Historias sugeridas

- Como superadmin, quiero ver todas las suscripciones y su estado para saber quién está al día.
- Como superadmin, quiero registrar un pago manual para desbloquear un negocio.
- Como superadmin, quiero suspender/reactivar una suscripción con auditoría.
- Como negocio, quiero ver mi plan, vencimiento y consumo.
- Como negocio, quiero pagar/renovar mi suscripción.
- Como sistema, quiero procesar webhooks idempotentes de Mercado Pago.
- Como sistema, quiero aplicar gracia y suspensión automáticamente.
- Como superadmin, quiero ver MRR, vencimientos y clientes morosos.

## 10. Fases

1. Modelo y pagos manuales.
2. Estado automático y dunning interno.
3. UI de negocio “Mi plan”.
4. Mercado Pago checkout/webhook.
5. Prorrateo y upgrades.
