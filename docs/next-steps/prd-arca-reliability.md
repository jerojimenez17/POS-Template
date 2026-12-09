# PRD — Confiabilidad fiscal ARCA

## 1. Objetivo

Hacer que la emisión fiscal sea recuperable, observable y segura ante fallas de ARCA, certificados vencidos, timeouts o respuestas inciertas. Es el próximo paso después de cerrar el PRD de planes/features.

## 2. Estado actual

- WSAA y WSFEv1 directos.
- Emisión de factura y nota de crédito.
- Cache de ticket WSAA.
- `consult_voucher` del proveedor directo todavía no está implementado (`501`).
- No hay reintento automático completo para respuestas inciertas.
- No hay panel de estado fiscal por negocio.
- Los certificados se cifran y no se exponen.

## 3. Alcance

### Incluido

- Reconciliación de comprobantes.
- Reintentos idempotentes.
- Estados de emisión.
- Monitoreo de certificados.
- Alertas de vencimiento y errores.
- Historial de intentos.
- Reintento manual desde Superadmin.
- Diagnóstico de conectividad ARCA.
- Separación entre emisión del negocio y facturación SaaS.

### Fuera de alcance

- Facturación fiscal de la suscripción SaaS usando el certificado del tenant.
- Multi-CUIT por negocio.
- Libro IVA completo en esta fase.
- Cambios en reglas impositivas.

## 4. Flujo de emisión robusto

```text
1. Validar feature hasAfipBilling y datos fiscales.
2. Crear intención de emisión con idempotency key.
3. Consultar último comprobante.
4. Enviar FECAESolicitar.
5. Si timeout/error de transporte:
   - no asumir rechazo;
   - consultar FECompConsultar;
   - reconciliar por CAE/número;
   - reintentar solo si es seguro.
6. Guardar snapshot fiscal autorizado.
7. Actualizar estado y auditoría.
```

## 5. Modelo

```text
FiscalIssuance
  id
  business_id
  kind
  status              PENDING | AUTHORIZED | REJECTED | UNKNOWN | RECONCILED
  idempotency_key
  point_of_sale
  voucher_type
  number
  cae
  cae_vencimiento
  total
  last_error_code
  attempts
  created_at
  updated_at

FiscalAttempt
  issuance_id
  attempt_number
  request_id
  started_at
  finished_at
  result
  safe_error_code
```

## 6. Certificados

- Estado: configurado, incompleto, vencido, por vencer.
- Fecha de vencimiento visible.
- Alertas a 30/15/7 días.
- Fingerprint.
- No mostrar PEM ni clave.
- Prueba de conexión con WSAA.
- Registro de último error seguro.

## 7. API

- `POST /api/v1/fiscal/invoices` con idempotencia.
- `GET /api/v1/fiscal/issuances/{id}`.
- `POST /api/v1/fiscal/issuances/{id}/reconcile`.
- `GET /api/v1/fiscal/health`.
- `GET /api/v1/admin/businesses/{id}/fiscal-health`.
- `POST /api/v1/admin/businesses/{id}/fiscal-reconcile`.
- `GET /api/v1/admin/businesses/{id}/fiscal-events`.

## 8. UI

### Negocio

- Estado fiscal.
- Último comprobante.
- Errores recientes seguros.
- Reintentar reconciliación.
- Certificado por vencer.

### Superadmin

- Semáforo ARCA por negocio.
- Errores agrupados por código.
- Certificados por vencer.
- Última emisión.
- Acción de diagnóstico.
- No exponer certificados.

## 9. Criterios de aceptación

- Un timeout no genera doble comprobante.
- La reconciliación recupera un CAE existente.
- Un comprobante desconocido no se marca como autorizado sin CAE.
- Un certificado vencido bloquea la emisión con mensaje claro.
- El panel muestra el estado fiscal de cada negocio.
- Los reintentos son idempotentes y auditados.
- No se filtran certificados ni claves.

## 10. Historias sugeridas

- Como negocio, quiero reintentar una emisión incierta sin duplicar comprobantes.
- Como Superadmin, quiero ver el estado ARCA de cada negocio.
- Como Superadmin, quiero ver certificados próximos a vencer.
- Como sistema, quiero reconciliar un comprobante por CAE/número.
- Como operador, quiero diagnosticar conectividad WSAA/WSFEv1.
- Como auditor, quiero ver todos los intentos de emisión.

## 11. Fases

1. Reconciliación directa y estados de emisión.
2. Reintentos idempotentes y tests de timeout.
3. Panel de salud fiscal.
4. Alertas de certificados.
5. Diagnóstico y operación asistida.
