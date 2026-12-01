# 04 — Brechas y propuestas: lo que la API necesita además de las actions

> Este documento responde a una pregunta distinta del relevamiento: **no qué hacen las actions, sino qué les falta** para que la API sea un producto completo, seguro y operable.  
> Base: 119 exports relevados, schema Prisma, auth actual y docs existentes. Las decisiones cerradas están en [06-decisiones.md](./06-decisiones.md).

---

## 1. Método y conclusión

Se comparó el universo de actions contra cuatro dimensiones:

1. **Cobertura funcional:** ¿existe un caso de uso para cada operación que el negocio necesita?
2. **Cobertura transversal:** ¿la API resuelve idempotencia, paginación, errores, auditoría, archivos, eventos?
3. **Cobertura de seguridad:** ¿auth, RBAC, tenant, secretos, rate limit, validación, PII?
4. **Cobertura operativa:** ¿Docker, migraciones, backups, observabilidad, CI/CD, rollback?

**Conclusión:** el AS-IS cubre bien el “día a día” de venta, stock, caja y fiscal, pero tiene **huecos estructurales** en identidad/usuarios, administración de planes, auditoría, archivos, notificaciones y operación. Varios de esos huecos no son “features nuevas”: son **prerrequisitos** para que la API no repita los problemas actuales.

### 1.1 Semáforo de cobertura

| Área | Cobertura AS-IS | Qué falta |
|---|---|---|
| Ventas | 🟡 Alta, con riesgo financiero | Precios server-side, idempotencia, reglas de edición/borrado |
| Devoluciones/NC | 🟢 Alta | Exposición como API, conciliación, permisos |
| Caja | 🟡 Media | Arqueos, categorías de movimiento, auditoría, concurrencia |
| Stock | 🟡 Media | Constraints, importación robusta, historial de precios |
| Clientes/Cuenta | 🟡 Media | Ledger contable, PII, documento único por tenant |
| Fiscal | 🟢 Alta | KMS, rotación, sandbox, observabilidad, API |
| Usuarios | 🔴 Nula | ABM, roles/permisos, invitaciones, sesiones, MFA |
| Planes/features | 🟡 Parcial | CRUD, overrides, entitlements API, cache |
| Administración | 🟡 Parcial | Superadmin seguro, auditoría, suscripciones |
| Archivos | 🔴 Nula (cliente) | Presign, validación, antivirus, ownership |
| Notificaciones | 🟡 Parcial (Pusher) | Email/push, templates, preferencias, outbox |
| Reportes | 🟡 Media | Exports server-side, timezone, read models |
| Operación | 🔴 Nula para API | Docker, CI/CD, migraciones, backups, observabilidad |

---

## 2. Brechas funcionales

### 2.1 ABM de usuarios del negocio (gap más importante)

**Estado actual:** no existe. `RegisterSchema` y `BusinessUserSchema` están definidos pero no hay actions de alta/edición/baja. Un `ADMIN` no puede crear vendedores, asignar cajas, cambiar roles ni resetear passwords. El único camino es tocar DB o usar `promoteToAdmin` (sin auth).

**Qué debe existir:**

| Capacidad | Regla |
|---|---|
| Listar usuarios del tenant | ADMIN ve sólo su `businessId`; paginado; búsqueda por nombre/email/rol. |
| Crear usuario | Email único global; rol permitido (`ADMIN`/`USER`); `businessId` del actor; password temporal o invitación. |
| Editar usuario | Nombre, email, rol, caja; no puede cambiar `businessId`; no puede crear `SUPER_ADMIN`. |
| Desactivar/eliminar | Soft delete; no puede eliminar el último ADMIN; no puede eliminarse a sí mismo si es el último. |
| Asignar caja | La caja debe pertenecer al tenant; una caja por usuario (modelo actual). |
| Reset de password | Token de un solo uso; email; TTL; rate limit. |
| Invitar | Token, TTL, rol; aceptar crea usuario; reenviar; revocar. |
| Sesiones | Listar y revocar sesiones/refresh tokens. |
| MFA | Enroll/verify/disable; obligatorio para ADMIN/SUPER opcional. |
| Auditoría | Cada cambio con actor, antes/después, IP, request_id. |

**Endpoints propuestos:**

```http
GET    /api/v1/users?search=&role=&status=&cursor=
POST   /api/v1/users
GET    /api/v1/users/{id}
PATCH  /api/v1/users/{id}
DELETE /api/v1/users/{id}                 # soft delete
PATCH  /api/v1/users/{id}/role
PATCH  /api/v1/users/{id}/cashbox
POST   /api/v1/users/{id}/reset-password
GET    /api/v1/users/{id}/sessions
DELETE /api/v1/users/{id}/sessions/{sid}
POST   /api/v1/users/invite
POST   /api/v1/invitations/{token}/accept
GET    /api/v1/invitations
DELETE /api/v1/invitations/{id}
POST   /api/v1/auth/mfa/enroll
POST   /api/v1/auth/mfa/verify
```

**Aceptación mínima:**

- Un ADMIN de A recibe 404 al pedir un usuario de B.
- No se puede crear un `SUPER_ADMIN` desde `/users`.
- No se puede degradar/eliminar al último ADMIN.
- Invitación expirada/reutilizada → 410/409.
- Todo cambio queda en `AuditEvent`.

---

### 2.2 RBAC y permisos granulares

**Estado actual:** tres roles hardcodeados y chequeos ad-hoc. No hay forma de decir “este usuario puede ver reportes pero no editar precios”.

**Propuesta:**

- Mantener roles base por compatibilidad.
- Agregar permisos (`resource:action`) y roles como presets.
- `GET /auth/me` devuelve `permissions[]`.
- `require_permission` en cada caso de uso.
- Matriz inicial:

| Permiso | SUPER_ADMIN | ADMIN | USER |
|---|---|---|---|
| `business:read` | ✅ (admin) | ✅ | ✅ |
| `business:write` | ✅ (admin) | ✅ | ❌ |
| `users:manage` | ✅ (admin) | ✅ | ❌ |
| `catalog:read` | ✅ | ✅ | ✅ |
| `catalog:write` | ✅ | ✅ | ❌ |
| `sales:create` | ✅ | ✅ | ✅ |
| `sales:read_all` | ✅ | ✅ | ❌ |
| `sales:update` | ✅ | ✅ | ❌ (ver AUT-02) |
| `sales:delete` | ✅ | ✅ (política) | ❌ |
| `cash:operate` | ✅ | ✅ | ✅ |
| `cash:manage` | ✅ | ✅ | ❌ |
| `clients:manage` | ✅ | ✅ | ❌ |
| `fiscal:read` | ✅ | ✅ | ❌ |
| `fiscal:issue` | ✅ | ✅ | ✅ (si plan) |
| `reports:read_all` | ✅ | ✅ | ❌ |
| `admin:businesses` | ✅ | ❌ | ❌ |
| `admin:plans` | ✅ | ❌ | ❌ |
| `audit:read` | ✅ | ✅ (tenant) | ❌ |

- Los permisos se evalúan server-side; la UI sólo oculta botones.
- Tests de matriz por endpoint (rol × tenant × feature).

---

### 2.3 Features, planes y entitlements

**Estado actual:** `PlanDefinition` existe, pero:

- No hay CRUD de planes (sólo seeds).
- No hay overrides por negocio (`getEffectivePlan` pasa `null`).
- No hay endpoint de entitlements para la UI.
- `maxUsers` no se aplica.
- `maxCashboxes` no se aplica como límite.
- Docs y seeds discrepan (PRO vs ENTERPRISE).
- No hay `hasApiAccess`, `hasCustomBranding`, etc. (docs de enhancements los mencionan, schema no).
- No hay invalidación de cache al cambiar plan.

**Propuesta:**

- `PlanDefinition` con `features` y `limits` JSON validados por schema versionado (`features_version`).
- `BusinessFeatureOverride` (feature/límite, valor, motivo, vencimiento, actor).
- `GET /businesses/me/entitlements` → plan, features, limits, overrides, `version`.
- `GET/PUT /admin/businesses/{id}/entitlements`.
- `GET/POST/PATCH/DELETE /admin/plans`.
- Cache de entitlements por `businessId + version`; invalidar en write.
- Reglas:
  - Un plan inactivo no se puede asignar.
  - No borrar plan con negocios; desactivar.
  - Overrides auditados y con expiración opcional.
  - Límites numéricos enteros ≥ 0; `999999` = ilimitado (o `null`).
  - Features booleanas; default false si no existe.
- Migración: backfill de `PlanDefinition` desde `PLAN_SEEDS`; decidir matriz comercial correcta.

**Endpoints:**

```http
GET    /api/v1/businesses/me/entitlements
GET    /api/v1/admin/plans
POST   /api/v1/admin/plans
GET    /api/v1/admin/plans/{id}
PATCH  /api/v1/admin/plans/{id}
DELETE /api/v1/admin/plans/{id}            # soft
GET    /api/v1/admin/businesses/{id}/entitlements
PUT    /api/v1/admin/businesses/{id}/entitlements
```

---

### 2.4 Suscripciones y facturación SaaS

**Estado actual:** `Business.accountStatus`, `lastPaymentDate`; `registerPaymentAction` sólo actualiza fecha/estado. No hay invoice, período, plan contratado, historial, ni integración de cobro.

**Propuesta:**

- `Subscription` (business, plan, status, period, trial, cancel_at).
- `SubscriptionInvoice` (número, período, monto, estado, vencimiento, pagado_at).
- `Payment` (proveedor, external_id, monto, estado, raw payload).
- Webhook del proveedor (MercadoPago/Stripe) idempotente y firmado.
- Dunning: `ACTIVO → MOROSO → DESACTIVADO` por reglas; grace period.
- Endpoints:
  - `GET /admin/businesses/{id}/subscription`.
  - `POST /admin/businesses/{id}/subscription`.
  - `GET /admin/businesses/{id}/invoices`.
  - `POST /admin/invoices/{id}/mark-paid`.
  - `POST /webhooks/payments/{provider}` (público, firmado).
- No bloquear v1 por esto; puede ir después de F9. Pero el modelo debe preverse para no rehacer `Business`.

---

### 2.5 Auditoría de negocio

**Estado actual:** sólo `OrderUpdate` (historial de venta) y movimientos operativos. No hay auditoría de login, cambios de rol, configuración, precios, ARCA, caja, superadmin.

**Propuesta:**

- `AuditEvent` append-only:
  - `id`, `occurred_at`, `business_id`, `actor_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `before`, `after`, `ip`, `user_agent`, `request_id`, `source`.
- Escritura en la misma transacción del caso de uso (o outbox si es cross-módulo).
- Índices por `(business_id, occurred_at)`, `(actor_id, occurred_at)`, `(resource_type, resource_id)`.
- Retención configurable; export; sin secretos/PII innecesaria.
- Endpoints:
  - `GET /audit-events?actor=&action=&resource=&from=&to=`.
  - `GET /audit-events/{id}`.
- Reglas: no update/delete; sólo append; hash chain opcional.

**Acciones a auditar como mínimo:**

- Login/logout/fallo de login, MFA, reset de password.
- Crear/editar/desactivar usuario, rol, caja.
- Cambio de plan/entitlements/estado de cuenta.
- Config ARCA/certificados.
- Venta, devolución, NC, pago, cancelación.
- Ajuste de stock/precio, borrado de producto/cliente.
- Apertura/cierre de caja, arqueo, diferencia.
- Superadmin: promover, borrar negocio, cambiar plan.

---

### 2.6 Notificaciones

**Estado actual:** Pusher para eventos; `lib/mail.ts` con Resend; no hay preferencias, templates, historial ni reintentos.

**Propuesta:**

- `Notification` (canal, template, recipient, status, payload, attempts).
- `NotificationPreference` (business/user, canal, tipo, opt-in).
- `NotificationTemplate` (key, subject, body, locale, version).
- Canales: email, push (PWA), WhatsApp (futuro), in-app.
- Outbox + worker con reintentos y dead-letter.
- Endpoints:
  - `GET /notifications`.
  - `PATCH /notifications/{id}/read`.
  - `GET/PUT /notification-preferences`.
  - `POST /admin/notifications/test` (solo admin).
- Reglas: no bloquear la request; idempotencia por `event_id`; unsubscribe; PII mínima.

---

### 2.7 Archivos e imágenes

**Estado actual:** subida directa a Firebase Storage desde el cliente; `ProductImage` sólo guarda URL. No hay validación server-side, ownership, cuotas ni antivirus.

**Propuesta:**

- `FileObject` (id, business_id, owner_id, bucket, key, mime, size, hash, status, created_at).
- `POST /files/presign` → URL firmada para PUT con content-type/tamaño máximo.
- `POST /files/{id}/complete` → validación (HEAD), antivirus, status.
- `GET /files/{id}` → URL firmada de descarga.
- `DELETE /files/{id}` → soft delete + limpieza.
- Reglas: MIME real por magic bytes; tamaño; extensión; ownership; cuotas por plan; no listar buckets; no SSRF.
- Migración: mantener Firebase Storage, pero la API firma/valida; luego S3/MinIO si se quiere.

---

### 2.8 Caja: arqueos, categorías y ajustes

**Estado actual:** movimientos con `total`, `paidMethod`, `seller`; sin tipo (ingreso/egreso), categoría, motivo, comprobante ni arqueo. `closeSession` calcula diferencia pero no la audita.

**Propuesta:**

- `CashMovementType` (`SALE`, `RETURN`, `DEPOSIT`, `WITHDRAWAL`, `ADJUSTMENT`, `EXPENSE`, `OTHER`).
- `CashMovementCategory` por tenant.
- `CashCount` (sesión, denominaciones, total, diferencia, actor).
- Endpoints:
  - `POST /cash-movements` con tipo/categoría/motivo.
  - `POST /cash-sessions/{id}/cash-counts`.
  - `GET /cash-sessions/{id}/reconciliation`.
- Reglas: no borrar movimientos; ajustes con auditoría; arqueo inmutable.

---

### 2.9 Compras, proveedores y depósitos

**Estado actual:** proveedores y stock; no hay orden de compra, factura de proveedor, pago a proveedor, recepción, depósito/multi-sucursal ni transferencia.

**Propuesta (post-v1, pero prever modelo):**

- `PurchaseOrder`, `PurchaseOrderItem`, `SupplierInvoice`, `SupplierPayment`, `GoodsReceipt`.
- `Warehouse`, `StockLocation`, `StockTransfer`.
- Endpoints `/purchases`, `/suppliers/{id}/invoices`, `/warehouses`, `/stock-transfers`.
- Reglas: recepción actualiza stock; costo promedio; cuentas por pagar.

> No incluir en v1 salvo que sea requisito comercial; el roadmap debe dejar el modelo extensible.

---

### 2.10 Precios, promociones e impuestos

**Estado actual:** `Product.price`, `salePrice`, `gain`, `client_bonus`; descuentos por orden. No hay listas de precios, promociones, impuestos configurables ni historial de precios.

**Propuesta:**

- `PriceList` (tenant, nombre, moneda, vigencia) y `ProductPrice` (producto, lista, precio).
- `Promotion` (tipo, condiciones, vigencia, prioridad) — complejo; post-v1.
- `TaxRate` (tenant, nombre, alícuota, default).
- `PriceHistory` (producto, precio anterior/nuevo, actor, motivo).
- Endpoints `/price-lists`, `/products/{id}/prices`, `/tax-rates`.
- Reglas: la venta usa la lista vigente; promociones evaluadas server-side; auditoría.

---

### 2.11 Datos, privacidad y ciclo de vida

**Estado actual:** sin soft delete, retención, export/borrado por titular, ni backup documentado.

**Propuesta:**

- Soft delete (`deleted_at`) en entidades de negocio; hard delete sólo por job de retención.
- `GET /me/data-export` (job + URL firmada).
- `POST /me/data-deletion` (solicitud + revisión + retención legal).
- Retención por tipo (ventas/fiscal > clientes > logs).
- Anonimización de PII en logs.
- Backups cifrados, restore probado, runbook.

---

### 2.12 Integraciones, API keys y webhooks

**Estado actual:** ninguno.

**Propuesta:**

- `ApiKey` (business, name, hash, scopes, last_used, expires).
- `WebhookEndpoint` (url, secret, events, active) y `WebhookDelivery` (status, attempts, response).
- Firma HMAC + timestamp + idempotencia.
- Endpoints `/api-keys`, `/webhooks`.
- Reglas: scopes mínimos; rotación; no secretos en logs; reintentos con backoff; dead-letter.

---

## 3. Brechas transversales de la API

| Capacidad | Estado AS-IS | Propuesta API | Prioridad |
|---|---|---|---|
| Contrato de errores | Heterogéneo | RFC 7807 + `code` estable + `request_id` | P0 |
| Validación | Zod/manual mixto | Pydantic estricto + OpenAPI | P0 |
| Paginación | Parcial | Cursor opaco + `limit` máx 100 | P0 |
| Filtros/orden | Ad-hoc | Whitelist por endpoint | P1 |
| Idempotencia | Sólo pagos/NC | Header + tabla en todas las escrituras financieras | P0 |
| Concurrencia | Locks parciales | `SELECT FOR UPDATE`/optimistic locking + `If-Match` | P0 |
| Dinero | Float | Decimal + string JSON + tests de propiedad | P0 |
| Fechas/timezone | Mixto | UTC + timezone del negocio en reportes | P1 |
| Rate limit | En memoria/global | Redis distribuido por IP/user/tenant | P0 |
| Auditoría | Sólo ventas | `AuditEvent` transversal | P0 |
| Eventos | Pusher inline | Outbox + worker + canales privados | P1 |
| Archivos | Cliente directo | Presign + validación + ownership | P1 |
| Búsqueda | SQL `contains` | Índices/trigram/full-text según caso | P2 |
| Cache | `revalidateTag` | Cache de entitlements + ETag | P1 |
| Versionado | Ninguno | `/api/v1` + deprecación | P0 |
| OpenAPI | Ninguno | 3.1 + diff en CI + cliente TS | P0 |
| Request ID | Ninguno | `X-Request-ID` + logs/trazas | P0 |
| Errores de dominio | Strings | Códigos + mapeo HTTP | P0 |
| Bulk | Algunos | Endpoints batch con límites | P1 |
| Async jobs | `after()` | Worker + estados + polling | P1 |
| Webhooks | Ninguno | Firma + reintentos | P2 |
| API keys | Ninguno | Scopes + hash | P2 |

---

## 4. Brechas de seguridad

| Control | Estado AS-IS | Target | Prioridad |
|---|---|---|---|
| Auth propia (JWT + refresh) | No existe en la API | Access 15 min + refresh rotativo + CSRF | P0 |
| Refresh/revocación | No | Refresh rotativo + revocación | P1 |
| MFA | No | TOTP/WebAuthn para admin | P1 |
| Password policy/lockout | No | Argon2id + lockout + rate limit | P0 |
| Email verification | No exigida | Verificación obligatoria para credenciales | P1 |
| OAuth linking | `allowDangerousEmailAccountLinking` | Vincular sólo con email verificado | P0 |
| CSRF | Next maneja | Token/SameSite si cookie; CORS estricto | P0 |
| CORS | No configurado | Allowlist por entorno | P0 |
| Tenant isolation | Parcial | Repositorio obligatorio + tests | P0 |
| RBAC | Roles ad-hoc | Permisos + matriz + tests | P0 |
| Secretos | `.env` + default key | KMS/Docker secrets + rotación | P0 |
| Cifrado cert/key | AES-CBC + default | AEAD + key ID + rotación | P0 |
| Rate limit | En memoria/global | Redis + por IP/user/tenant | P0 |
| Login brute force | No | Rate limit + lockout | P0 |
| Realtime | Canales públicos | Canales privados + auth | P1 |
| Archivos | Cliente directo | Presign + MIME real + antivirus | P1 |
| SSRF | No aplica | Allowlist de URLs externas | P2 |
| PII en logs | Riesgo | Redacción estructurada | P0 |
| Auditoría | Parcial | Inmutable + retención | P0 |
| Dependencias | Sin escaneo API | pip-audit/Trivy/SAST en CI | P0 |
| Backups | No documentados | PITR + restore probado | P0 |
| Pentest | No | Antes de F10 | P1 |

---

## 5. Brechas de datos

### 5.1 Constraints e índices

| Falta | Por qué importa | Propuesta |
|---|---|---|
| Unique `Product.code` por tenant | Evita duplicados de SKU | Índice único parcial `(business_id, code)` donde `code IS NOT NULL` |
| Unique factura `(business_id, point_of_sale, voucher_type, invoice_number)` | Evita duplicados fiscales | Índice único |
| Check `amount >= 0` / `total >= 0` | Integridad | Check constraints (o trigger) |
| Check descuento 0–100 | Integridad | Check |
| Unique `Client` documento por tenant | Evita colisiones DNI | Unique `(business_id, fiscal_document_number)` |
| FK/índice en `SaleReturnItem.order_item_id` | Integridad de devoluciones | FK existente; revisar `onDelete` |
| Índice parcial NC | Evita doble NC | Replicar en Alembic |
| `LedgerEntry` | Historial de balance | Tabla nueva |
| `AuditEvent` | Auditoría | Tabla nueva |
| `IdempotencyKey` | Replay | Tabla nueva |
| `OutboxEvent` | Eventos | Tabla nueva |

### 5.2 Migración de dinero

- **Problema:** `Float` en casi todos los montos; `PaymentVoucher` usa `Decimal`.
- **Propuesta:** 
  1. F0: ADR + medición de diferencias.
  2. F2/F3: dominio Decimal; escritura cuantizada a 2 decimales en columnas Float.
  3. F5: agregar columnas `numeric(14,2)` paralelas; backfill; leer de nuevas; escribir en ambas (sólo durante migración controlada).
  4. F10: drop de columnas Float.
- **Regla:** prohibido `float` en Python para dinero; tests de propiedad y reconciliación diaria.

### 5.3 Nuevas tablas mínimas

```text
UserInvitation
Role
Permission
RolePermission
UserRole
Session / RefreshToken
ApiKey
AuditEvent
IdempotencyKey
OutboxEvent
BusinessFeatureOverride
Subscription
SubscriptionInvoice
Payment
FileObject
CashCount
LedgerEntry
Notification / NotificationPreference / NotificationTemplate
WebhookEndpoint / WebhookDelivery
```

> No todas son v1; el orden está en el roadmap. Las que son P0 para seguridad/operación: `AuditEvent`, `IdempotencyKey`, `OutboxEvent`, `Role/Permission`, `RefreshToken`, `BusinessFeatureOverride`.

---

## 6. Casos de uso que la API debe agregar (resumen de endpoints)

> Además de los endpoints de paridad con las actions.

### 6.1 Identidad

```http
POST /auth/login
POST /auth/refresh
POST /auth/logout
GET  /auth/me
POST /auth/forgot-password
POST /auth/reset-password
POST /auth/verify-email
POST /auth/mfa/enroll
POST /auth/mfa/verify
GET  /users
POST /users
GET  /users/{id}
PATCH /users/{id}
DELETE /users/{id}
PATCH /users/{id}/role
PATCH /users/{id}/cashbox
POST /users/{id}/reset-password
GET  /users/{id}/sessions
DELETE /users/{id}/sessions/{sid}
POST /users/invite
POST /invitations/{token}/accept
```

### 6.2 Tenancy/planes

```http
GET  /businesses/me
PATCH /businesses/me
GET  /businesses/me/entitlements
GET  /businesses/me/config
PATCH /businesses/me/config
GET  /businesses/me/print-settings
PUT  /businesses/me/print-settings
GET  /admin/plans
POST /admin/plans
PATCH /admin/plans/{id}
DELETE /admin/plans/{id}
GET  /admin/businesses/{id}/entitlements
PUT  /admin/businesses/{id}/entitlements
```

### 6.3 Operación

```http
GET  /health
GET  /ready
GET  /metrics
GET  /audit-events
GET  /notifications
PATCH /notifications/{id}/read
GET  /notification-preferences
PUT  /notification-preferences
POST /files/presign
POST /files/{id}/complete
GET  /files/{id}
DELETE /files/{id}
GET  /api-keys
POST /api-keys
DELETE /api-keys/{id}
GET  /webhooks
POST /webhooks
PATCH /webhooks/{id}
DELETE /webhooks/{id}
```

### 6.4 Casos de negocio faltantes

```http
POST /sales/quote                 # precio server-side
GET  /sales/{id}/receipt          # datos de comprobante
POST /cash-sessions/{id}/cash-counts
GET  /cash-sessions/{id}/reconciliation
POST /clients/{id}/balance-adjustments
GET  /reports/export
POST /admin/users/{id}/promote
POST /admin/businesses/{id}/impersonate   # opcional, auditado
```

---

## 7. Priorización

### 7.1 P0 — Antes de exponer escrituras

| Ítem | Motivo |
|---|---|
| Auth propia + tenant context | Sin esto no hay API segura |
| Repositorio con tenant obligatorio + tests | Evita repetir TEN-01..05 |
| Idempotencia financiera | Evita duplicados |
| Precios/totales server-side | Evita fraude/descuadre |
| AuditEvent | No repudiable |
| Secretos/cifrado AEAD | Certificados ARCA |
| Rate limit distribuido | Abuso |
| Error/contrato/OpenAPI | Integración |
| Corregir/deshabilitar P0 del AS-IS | Riesgo actual |

### 7.2 P1 — Durante F1–F6

| Ítem | Fase |
|---|---|
| RBAC/permisos | F1/F9 |
| Entitlements + overrides | F1/F9 |
| Usuarios/invitaciones | F9 |
| Archivos presign | F9 |
| Canales privados + outbox | F6 |
| LedgerEntry | F5 |
| CashCount | F4 |
| Exports server-side | F8 |

### 7.3 P2 — Post-v1

| Ítem | Motivo |
|---|---|
| Suscripciones/invoices | Producto SaaS maduro |
| Compras/depósitos | Expansión |
| Precios/promociones/impuestos | Expansión |
| API keys/webhooks | Integraciones |
| Data export/borrado | Compliance |
| Multi-moneda | Expansión |

---

## 8. Decisiones que hay que tomar

| ID | Pregunta | Impacto | Recomendación |
|---|---|---|---|
| GAP-01 | ¿El ABM de usuarios va en F9 o antes? | Bloquea operación diaria de ADMIN | Adelantar un MVP en F1/F2 (list/create/deactivate) y completar en F9. |
| GAP-02 | ¿Roles fijos o permisos? | Diseño de authz | Permisos internos con presets de rol; UI sigue mostrando 3 roles. |
| GAP-03 | ¿Plan PRO incluye AFIP/catálogo? | Comercial + tests | Decidir con negocio; alinear seeds/docs. |
| GAP-04 | ¿Usuarios existentes se migran a Argon2id? | Seguridad | Rehash al login; no forzar reset masivo. |
| GAP-05 | ¿LedgerEntry reemplaza `Client.balance`? | Contabilidad | Mantener `balance` como caché y `LedgerEntry` como fuente; reconciliar. |
| GAP-06 | ¿Firebase Storage o S3/MinIO? | Archivos | Abstraer; mantener Firebase en v1. |
| GAP-07 | ¿Pusher o WebSocket? | Realtime | Pusher en v1; puerto de eventos. |
| GAP-08 | ¿Se permite borrar ventas? | Compliance | Soft delete + auditoría; no si fiscal. |
| GAP-09 | ¿Multi-sucursal/depósito en v1? | Modelo | No; prever `Warehouse`/`StockLocation`. |
| GAP-10 | ¿API keys en v1? | Integraciones | No; post-v1. |

---

## 9. Backlog de epics propuesto

| Epic | Alcance | Fase |
|---|---|---|
| EP-01 | Fundaciones API + Docker + CI | F0 |
| EP-02 | Auth propia + tenant context | F0/F1 |
| EP-03 | P0 security fixes AS-IS | F0 |
| EP-04 | Catálogo + inventario | F2 |
| EP-05 | Ventas + quote + idempotencia | F3 |
| EP-06 | Caja + Z-report + arqueo | F4 |
| EP-07 | Clientes + ledger + pagos | F5 |
| EP-08 | Fiscal/ARCA + NC + vouchers | F6 |
| EP-09 | Público + anti-abuso | F7 |
| EP-10 | Reportes + exports | F8 |
| EP-11 | Usuarios + RBAC + invitaciones + MFA | F9 |
| EP-12 | Planes + entitlements + overrides | F9 |
| EP-13 | Auditoría + notificaciones + archivos | F9 |
| EP-14 | Decommission + pentest + DR | F10 |
| EP-15 | Suscripciones SaaS (post-v1) | Post |
| EP-16 | Compras/depósitos (post-v1) | Post |
| EP-17 | API keys/webhooks (post-v1) | Post |

---

## 10. Resumen para decisión

Si tuviéramos que elegir **sólo cinco cosas** para que la API no fracase, serían:

1. **Tenant derivado del token y repositorio obligatorio** (no confiar en IDs/body).
2. **Precios y totales server-side** (quote + venta).
3. **Idempotencia financiera** (venta, pago, devolución, NC).
4. **ABM de usuarios + RBAC** (sin esto el ADMIN no puede operar su negocio).
5. **Auditoría + cifrado de secretos + rate limit distribuido** (operación y confianza).

Todo lo demás (suscripciones, compras, promociones, webhooks) es valioso, pero puede esperar a que la base esté sana.
