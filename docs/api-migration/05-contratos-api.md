# 05 — Contratos de API v1

> **Estado:** implementado F0–F4. OpenAPI 3.1 es la fuente de verdad.  
> **Base local:** `http://localhost:8000/api/v1`.  
> **Auth:** JWT emitido por FastAPI; tenant derivado del token.

---

## 1. Convenciones

| Tema | Decisión |
|---|---|
| Base path | `/api/v1` |
| Formato | JSON UTF-8 |
| Errores | `application/problem+json` |
| Fechas | ISO 8601 UTC |
| Dinero | String decimal (`"1500.00"`) |
| Cantidades | String decimal (`"2.5"`) |
| IDs | String (`cuid` existentes; UUIDv7 nuevos) |
| Paginación | Cursor opaco (`next_cursor`) |
| Límite de página | 1–100, default 50 |
| Idempotencia | `Idempotency-Key` en ventas/devoluciones/pagos |
| Auth | `Authorization: Bearer <access_token>` |
| Tenant | Derivado del token; nunca del body |
| Versionado | Aditivo; cambios incompatibles → `/v2` |

---

## 2. Headers

### Request

| Header | Uso |
|---|---|
| `Authorization: Bearer <jwt>` | Access token |
| `Content-Type: application/json` | Body JSON |
| `X-CSRF-Token` | Refresh/logout (double-submit con cookie `pos_csrf`) |
| `Idempotency-Key` | `POST /sales`, `POST /sales/{id}/returns` |
| `X-Request-ID` | Opcional; la API genera uno si falta |
| `X-Business-Id` | Sólo `/admin/*` con SUPER_ADMIN; auditado |

### Response

| Header | Uso |
|---|---|
| `X-Request-ID` | Eco/generado |
| `X-RateLimit-*` | Rate limit |
| `Retry-After` | 429/503 |
| `Location` | 201 Created |

---

## 3. Auth

### Login

```http
POST /api/v1/auth/login
Content-Type: application/json

{"email":"<email>","password":"<password>"}
```

Devuelve `access_token`, `user`, `business`, `entitlements`.
Setea cookies `pos_refresh` (`httpOnly`) y `pos_csrf` (legible).

### Refresh / logout

```http
POST /api/v1/auth/refresh
X-CSRF-Token: <valor cookie pos_csrf>

POST /api/v1/auth/logout
X-CSRF-Token: <valor cookie pos_csrf>
```

Refresh rota el token; replay de un token revocado revoca toda la familia.

### Reglas

- Access JWT HS256, 15 min.
- Refresh opaco 30 días, hash SHA-256 en `RefreshToken`.
- No se acepta `business_id` en bodies autenticados.
- Cross-tenant → `404`.

---

## 4. Errores

```json
{
  "type": "https://api.pos/errors/validation-error",
  "title": "Datos inválidos",
  "status": 422,
  "detail": "La solicitud contiene datos inválidos.",
  "message": "La solicitud contiene datos inválidos.",
  "code": "VALIDATION_ERROR",
  "request_id": "req_...",
  "errors": [
    {"field": "items.0.quantity", "code": "greater_than", "message": "..."}
  ]
}
```

| Código | HTTP | Uso |
|---|---:|---|
| `UNAUTHENTICATED` | 401 | Token ausente/vencido |
| `FORBIDDEN` | 403 | Rol insuficiente o feature de plan |
| `CSRF_FAILED` | 403 | CSRF inválido |
| `ACCOUNT_DISABLED` | 403 | Negocio `DESACTIVADO` |
| `DELINQUENT` | 403 | Negocio `MOROSO` |
| `LIMIT_EXCEEDED` | 409 | Límite de plan/cuota |
| `CONFLICT` | 409 | Duplicado/estado incompatible |
| `IDEMPOTENCY_CONFLICT` | 409 | Misma key, payload distinto |
| `NOT_FOUND` | 404 | Recurso inexistente/otro tenant |
| `UNPROCESSABLE` | 422 | Regla de negocio |
| `VALIDATION_ERROR` | 422 | Input inválido |
| `RATE_LIMITED` | 429 | Rate limit |
| `DEPENDENCY_UNAVAILABLE` | 503 | DB/Redis |
| `INTERNAL_ERROR` | 500 | Error no esperado |

---

## 5. Paginación

```http
GET /api/v1/products?limit=50&cursor=<opaque>
```

```json
{
  "data": [],
  "page": {"next_cursor": "eyJ...", "has_more": true, "limit": 50}
}
```

- `limit` 1–100.
- Cursor opaco; no interpretar del lado cliente.
- Filtros/orden por whitelist.

---

## 6. Idempotencia

`POST /sales`, `POST /sales/{id}/returns` y `POST /unpaid-orders/{id}/payments`
exigen `Idempotency-Key`.

| Caso | Resultado |
|---|---|
| Misma key + mismo payload | Misma respuesta guardada |
| Misma key + payload distinto | `409 IDEMPOTENCY_CONFLICT` |
| Key en proceso | `409 CONFLICT` |

Tabla `IdempotencyKey`:
`businessId`, `key`, `requestHash`, `status`, `responseStatus`, `responseBody`, `expiresAt`.
TTL 24 h. La key y la venta se commitean en la misma transacción.

---

## 7. Rate limiting

| Ámbito | Ejemplo |
|---|---|
| Login | 5 intentos / 5 min por IP+email |
| API autenticada | 120 req/min por usuario |
| Catálogo público | 60 req/min por IP |
| Pedido público | 5 req/min por IP |

Default in-memory (una instancia); Redis opcional para multi-instancia.

---

## 8. Endpoints actuales

> `AUTH`: `P` público, `T` access token, `A` ADMIN, `S` SUPER_ADMIN.

### 8.1 Health / Auth / Tenancy

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET | `/health` | P | Liveness |
| GET | `/ready` | P | DB (+ Redis si configurado) |
| POST | `/auth/login` | P | Email/password |
| POST | `/auth/refresh` | P + cookie/CSRF | Rotación |
| POST | `/auth/logout` | P + cookie/CSRF | Revoca refresh |
| GET | `/auth/me` | T | Usuario + negocio + entitlements |
| GET | `/businesses/me` | T | Datos del tenant |
| GET | `/businesses/me/entitlements` | T | Plan, features, límites |

### 8.2 Catálogo

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET | `/products` | T | Lista/busca/pagina |
| POST | `/products` | A | Crea producto |
| GET | `/products/{id}` | T | Detalle |
| PATCH | `/products/{id}` | A | Edita producto/stock |
| DELETE | `/products/{id}` | A | Elimina |
| GET | `/products/lookup` | T | `code` o `barcode` |
| GET | `/products/prices` | T | `ids=a,b,c` |
| PATCH | `/products/{id}/catalog-visibility` | A | `{catalog}` |
| POST | `/products/{id}/images` | A | URLs de imágenes |
| DELETE | `/products/{id}/images/{imageId}` | A | Elimina metadata |
| POST | `/products/{id}/stock-adjustments` | A | `{delta, reason}` |
| POST | `/products/bulk/preview` | A | Clasifica CREATE/UPDATE/IGNORE |
| POST | `/products/bulk` | A | Importa filas JSON |
| POST | `/products/bulk/prices` | A | Precios/ganancia masivos |
| POST | `/products/bulk/amounts` | A | Stock masivo |
| GET | `/inventory/movements` | T | Filtros por producto/tipo/fecha |

#### 8.2.1 Carga masiva desde Excel

El archivo Excel se parsea en el frontend. La API **no recibe el archivo** ni lo
persiste: recibe filas normalizadas en JSON. Esto conserva la vista previa y el
mapeo de columnas por proveedor en el navegador y evita almacenar archivos de
usuarios.

`POST /products/bulk/preview` y `POST /products/bulk` aceptan:

```json
{
  "rows": [
    {
      "code": "A-001",
      "description": "Producto",
      "price": "100",
      "amount": "5",
      "brand_name": "Marca",
      "category_name": "Categoria",
      "subcategory_name": "Subcategoria",
      "supplier_id": "sup_...",
      "codebar": "779..."
    }
  ],
  "update_existing": true,
  "update_only": false,
  "metadata_only": false,
  "supplier_id": "sup_...",
  "discount": "10",
  "iva": "21",
  "gain": "50"
}
```

- La API resuelve o crea marcas, categorias y subcategorias por nombre.
- `supplier_id` a nivel request aplica a todo el lote; el de la fila tiene prioridad.
- `discount`, `iva` y `gain` activan la formula de precio usada por Excel.
- `metadata_only` actualiza solo descripcion/clasificacion/codigo de barras y
  preserva precio, stock y proveedor.
- `update_only` ignora codigos nuevos.
- La vista previa devuelve `CREATE`/`UPDATE`/`IGNORE` y los datos de cada fila.

### 8.3 Clasificación y proveedores

| Método | Path | Auth |
|---|---|---|
| GET/POST | `/categories` | T / A |
| PATCH/DELETE | `/categories/{id}` | A |
| GET/POST | `/brands` | T / A |
| PATCH/DELETE | `/brands/{id}` | A |
| GET/POST | `/subcategories` | T / A |
| PATCH/DELETE | `/subcategories/{id}` | A |
| GET/POST | `/suppliers` | T / A |
| PATCH/DELETE | `/suppliers/{id}` | A |
| GET/PUT | `/suppliers/{id}/excel-mapping` | T / A |

### 8.4 Ventas

| Método | Path | Auth | Notas |
|---|---|---|---|
| POST | `/sales/quote` | T | Precios/totales server-side |
| POST | `/sales` | T + `Idempotency-Key` | Venta atómica |
| GET | `/sales` | T | Filtros; USER sólo sus ventas |
| GET | `/sales/sellers` | T | Vendedores |
| GET | `/sales/{id}` | T | Detalle |
| GET | `/sales/{id}/receipt` | T | Datos de comprobante |
| GET | `/sales/{id}/history` | T | `OrderUpdate` |
| PATCH | `/sales/{id}` | A | Edición con reversión stock/caja |
| DELETE | `/sales/{id}` | A | Restaura stock/caja |
| POST | `/sales/{id}/returns` | T + `Idempotency-Key` | Devolución manual |
| POST | `/quotations` | T | Presupuesto sin stock/caja |

### 8.5 Caja

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET/POST | `/cashboxes` | T / A | Multi-caja según plan |
| PATCH/DELETE | `/cashboxes/{id}` | A | No borra con sesiones |
| GET | `/cashboxes/{id}/sessions` | T | Historial |
| GET | `/cash-sessions/active` | T | Sesión OPEN del usuario |
| POST | `/cash-sessions` | T | Abre caja asignada |
| POST | `/cash-sessions/{id}/close` | T | Genera Z-Report |
| GET | `/cash-sessions/{id}/z-report` | T | Reporte persistido |
| POST/GET | `/cash-sessions/{id}/count` | T | Arqueo por denominaciones en `zReport` |
| GET/POST | `/cash-movements` | T | Lista/crea movimiento |

### 8.6 Clientes y ventas impagas

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET/POST | `/clients` | T | Lista/busca/crea |
| GET/PATCH/DELETE | `/clients/{id}` | T | CRUD |
| GET | `/clients/{id}/balance` | T | `balance`, `ledger_balance`, `reconciled` |
| POST | `/clients/{id}/balance-adjustments` | T | Ajuste con motivo; crea `LedgerEntry` |
| GET | `/clients/{id}/ledger` | T | Historial paginado |
| GET | `/clients/{id}/unpaid-orders` | T | Órdenes impagas |
| GET/POST | `/unpaid-orders` | T | Lista/crea venta impaga |
| GET/PATCH | `/unpaid-orders/{id}` | T | Detalle/notas/seller; `status=confirmado` confirma pedido |
| POST | `/unpaid-orders/{id}/payments` | T + `Idempotency-Key` | Pago atómico |
| POST | `/unpaid-orders/{id}/cancel` | T | Revierte stock/saldo; bloquea con pagos |
| PATCH | `/unpaid-orders/{id}/discount` | T | Recalcula total/saldo |
| POST | `/unpaid-orders/{id}/items` | T | Agrega ítems |
| PATCH/DELETE | `/unpaid-orders/{id}/items/{itemId}` | T | Edita/elimina ítem |

> `LedgerEntry` es la fuente de verdad del saldo. Migraciones `0005_client_ledger`
> (tabla/backfill/índice fiscal) y `0006_numeric_money` (`NUMERIC(38,26)` para
> `Client.balance` y columnas del ledger). Prisma legacy lee/escribe el numérico
> como número, pero su schema sigue en `Float` hasta el cutover.

### 8.7 Fiscal

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET/PUT | `/fiscal/config` | A | Datos no secretos; cert/key sólo estado |
| GET/PUT | `/fiscal/points-of-sale` | A | Array de POS |
| GET | `/fiscal/certificates/status` | A | Metadatos; nunca cert/key |
| POST/DELETE | `/fiscal/certificates` | A | Valida, cifra AES-GCM y borra |
| POST | `/fiscal/invoices` | A | Emite factura y persiste snapshot/QR |
| POST | `/fiscal/credit-notes` | A + `Idempotency-Key` | NC total de venta |
| POST | `/fiscal/payments/{cashMovementId}/voucher` | A | Emite voucher |
| POST | `/fiscal/payments/{cashMovementId}/retry` | A | Reintenta voucher |
| GET | `/fiscal/vouchers/{id}` | A | Comprobante de pago |
| GET | `/fiscal/vouchers/{id}/status` | A | Estado |
| GET | `/fiscal/payments/{cashMovementId}/voucher` | A | Por movimiento |

> Emisión vía `ArcaProvider` (`mock` en tests, `http` configurable). El gateway
> real requiere variables `ARCA_*`; `mock` está bloqueado en producción.
> Certificados cifrados con AES-GCM; nunca se devuelven ni loguean.

### 8.8 Público

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET | `/public/businesses/{slug}` | P | Tenant desde slug |
| GET | `/public/businesses/{slug}/catalog` | P | Sólo `catalog=true`; rate limit |
| GET | `/public/businesses/{slug}/products/{id}` | P | Cross-tenant 404 |
| POST | `/public/businesses/{slug}/orders` | P | Precio server-side; no descuenta stock |

> El pedido público queda `pendiente`/`inpago`, sin impacto de stock ni saldo.

### 8.9 Reportes

| Método | Path | Auth | Notas |
|---|---|---|---|
| GET | `/reports/daily?date=` | A | Totales + stock activity del día |
| GET | `/reports/period?from=&to=` | A | Rango inclusivo + stock activity |
| GET | `/reports/rankings?year=&month=` | A | Code/price/quantity/income |
| GET | `/reports/stock?threshold=` | A | Unidades, costo y low stock |
| GET | `/reports/cash-movements?from=&to=` | A | Filas + total del filtro |
| GET | `/reports/export?report=&format=csv` | A | CSV en request |

> Pendiente: XLSX/PDF, job asíncrono y read models/índices.

### 8.10 Usuarios y admin

| Método | Path | Auth | Notas |
|---|---|---|---|
| POST | `/auth/register` | P | Crea usuario PENDING; login bloqueado |
| GET | `/auth/oidc/authorize` | P | OIDC + PKCE si está configurado |
| GET | `/auth/oidc/callback` | P | Vincula Account y emite JWT |
| GET/POST | `/users` | A | ADMIN del tenant |
| GET/PATCH/DELETE | `/users/{id}` | A | No cross-tenant |
| PATCH | `/users/{id}/role` | A | No permite SUPER_ADMIN |
| PATCH | `/users/{id}/cashbox` | A | Caja del tenant |
| POST | `/users/{id}/approve` | A | PENDING → ACTIVE |
| POST | `/users/{id}/reject` | A | PENDING → REJECTED |
| POST | `/users/{id}/disable` | A | ACTIVE → DISABLED; revoca sesiones |
| POST | `/users/{id}/enable` | A | → ACTIVE |
| POST | `/users/{id}/reset-password` | A | Revoca refresh tokens |
| GET | `/users/{id}/sessions` | A | RefreshToken |
| DELETE | `/users/{id}/sessions/{sid}` | A | Revoca sesión |
| GET | `/admin/permissions` | S | Catálogo RBAC |
| GET/POST | `/admin/roles` | S | Roles custom/sistema |
| PATCH/DELETE | `/admin/roles/{id}` | S | Roles custom; sistema bloqueado |
| PUT | `/admin/users/{id}/roles` | S | Asigna roles |
| GET/POST | `/admin/plans` | S | SUPER_ADMIN |
| PATCH/DELETE | `/admin/plans/{id}` | S | Bloquea planes asignados/default |
| GET | `/admin/businesses` | S | Todos los tenants |
| GET/PATCH | `/admin/businesses/{id}` | S | Datos/slug/timezone |
| GET/PUT | `/admin/businesses/{id}/entitlements` | S | Asigna plan/trial |
| PATCH | `/admin/businesses/{id}/status` | S | ACTIVO/MOROSO/DESACTIVADO |
| POST | `/admin/businesses/{id}/payments` | S | Sólo `lastPaymentDate`; historial pendiente |
| POST | `/admin/users/{id}/promote` | S | Promueve a ADMIN |
| GET | `/admin/audit-events` | S | `AuditEvent` |

> Pendiente: invitaciones, MFA, forgot/reset/verify por email, overrides por
> negocio, historial de pagos y RBAC granular.

---

## 9. Ejemplos

### Quote

```http
POST /api/v1/sales/quote
Authorization: Bearer <token>

{
  "items": [{"product_id": "clx1", "quantity": "2"}],
  "discount_percentage": "10"
}
```

```json
{
  "items": [{"product_id":"clx1","code":"A-001","description":"Producto A",
             "unit_price":"150.00","quantity":"2","subtotal":"300.00"}],
  "subtotal":"300.00",
  "discount_amount":"30.00",
  "total":"270.00",
  "currency":"ARS"
}
```

### Venta

```http
POST /api/v1/sales
Authorization: Bearer <token>
Idempotency-Key: 6f1c...

{
  "items": [{"product_id": "clx1", "quantity": "2"}],
  "discount_percentage": "10",
  "payment_method": "Efectivo"
}
```

```json
{
  "id": "ord_...",
  "total": "270.00",
  "status": "confirmado",
  "paid_status": "pago",
  "cash_movement_ids": ["cm_..."],
  "items": []
}
```

### Devolución

```http
POST /api/v1/sales/ord_.../returns
Idempotency-Key: 9a7b...

{
  "items": [{"order_item_id":"oi_...","quantity":"1","refund_amount":"150.00"}],
  "reason":"Cliente devolvió uno"
}
```

---

## 10. OpenAPI

- `GET /api/v1/openapi.json`.
- Swagger en `/docs` (deshabilitado en producción).
- Cambios breaking → nueva versión.
- Tests de contrato y ejemplos en CI.
