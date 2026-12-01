# 03 — Roadmap de migración a FastAPI

> **Enfoque:** Strangler Fig por módulos, con contrato primero, un solo writer por tabla y rollback por feature flag.  
> **Base:** [01-arquitectura-funcional.md](./01-arquitectura-funcional.md) y [02-prd-api.md](./02-prd-api.md).  
> **Unidad de planificación:** 1 iteración = 1 semana de un equipo de 2 personas (1 backend + 1 full-stack). Los estimados son relativos; ajustar según disponibilidad.

---

## 1. Principios del roadmap

1. **No big bang.** La UI sigue funcionando en todo momento.
2. **Primero seguridad, después exposición.** Los P0 del AS-IS se corrigen o se deshabilitan antes de abrir escrituras.
3. **Un owner por tabla.** Next y FastAPI no escriben la misma tabla.
4. **Contrato primero.** OpenAPI + tests de contrato antes de la fachada.
5. **Cutover por módulo y por tenant.** Canary → porcentaje → 100%.
6. **Migraciones expand/contract.** Nada destructivo hasta F10.
7. **Observabilidad desde F0.** Sin logs/métricas no hay cutover.
8. **Rollback barato.** Flag off y la versión vieja sigue desplegada.

---

## 2. Supuestos

| Supuesto | Detalle |
|---|---|
| Equipo | 1 backend Python/FastAPI + 1 full-stack Next; QA parcial; DevOps compartido. |
| Infra | Docker Compose en dev/staging; producción con PostgreSQL gestionado o contenedor con volumen persistente. |
| DB | Misma base PostgreSQL al inicio; sin migración de datos masiva. |
| Auth | FastAPI es la autoridad desde F1; NextAuth se mantiene en el front hasta migrar la UI. |
| Realtime | Pusher se mantiene; se abstrae detrás de un puerto de eventos. |
| Archivos | Firebase Storage se mantiene; se abstrae detrás de un puerto de archivos. |
| Fiscal | Cloud Function ARCA se mantiene; la API la invoca o se migra el cliente fiscal en F6. |
| Frontend | No se reescribe; sólo se cambian las actions por adaptadores. |

---

## 3. Vista general

```mermaid
gantt
    title Roadmap de migración (iteraciones relativas)
    dateFormat  X
    axisFormat  %s
    section Fundaciones
    F0 Fundaciones + P0           :f0, 0, 2
    section Identidad/Tenancy
    F1 Auth + tenancy + reads     :f1, after f0, 2
    section Catálogo
    F2 Catálogo + inventario      :f2, after f1, 3
    section Ventas
    F3 Ventas core                :f3, after f2, 4
    section Caja
    F4 Caja                       :f4, after f3, 2
    section Clientes
    F5 Clientes + ledger + pagos  :f5, after f4, 3
    section Fiscal
    F6 Fiscal/ARCA                :f6, after f5, 3
    section Público
    F7 Catálogo público           :f7, after f6, 2
    section Reportes
    F8 Reportes                   :f8, after f7, 2
    section Admin
    F9 Usuarios/planes/identidad  :f9, after f8, 3
    section Cierre
    F10 Decommission              :f10, after f9, 2
```

| Fase | Foco | Iteraciones | Depende de | Hito |
|---|---|---:|---|---|
| F0 | Fundaciones + P0 | 2 | — | `docker compose up` + baseline + P0 cerrados |
| F1 | Auth + tenancy + reads | 2 | F0 | API standalone con login/refresh; negocio, entitlements y products read |
| F2 | Catálogo + inventario | 3 | F1 | Productos/stock escritos por API en canary |
| F3 | Ventas core | 4 | F2 | Venta sin AFIP end-to-end por API |
| F4 | Caja | 2 | F3 | Apertura/cierre/Z-report por API |
| F5 | Clientes + ledger + pagos | 3 | F4 | Pago idempotente por API |
| F6 | Fiscal/ARCA | 3 | F5 | Factura/NC/payment voucher por API |
| F7 | Público | 2 | F6 | Pedido público con precios server-side |
| F8 | Reportes | 2 | F7 | Reportes y exports desde API |
| F9 | Usuarios/planes/identidad | 3 | F8 | ABM usuarios + entitlements + MFA/sesiones |
| F10 | Decommission | 2 | F9 | Server Actions retiradas; Prisma mínimo |

**Total:** ~28 iteraciones (~6–7 meses con 1 backend + 1 full-stack). Si se paraleliza F4/F8 o se suma un backend, puede bajar a ~4–5 meses. No es un compromiso de fecha; es una secuencia de riesgos.

---

## 4. Fases en detalle

### F0 — Fundaciones y cierre de P0 (2 iteraciones)

**Objetivo:** tener un esqueleto de API seguro, reproducible y testeable; cerrar los hallazgos que no pueden convivir con una API expuesta.

**Entregables:**

- ADRs 001–015 aprobados (auth, DB, ORM, IDs, dinero, Redis opcional, worker, realtime, Prisma).
- `pos-api/`:
  - `pyproject.toml`, Ruff, mypy/pyright, pytest, pytest-asyncio.
  - `app/main.py`, `app/core/*` (config, logging, errors, request_id, db, security, pagination, money, time, ids, idempotency, events).
  - `app/modules/<module>/{router,service,repository,schemas,models,policies}.py` con un módulo de ejemplo (`health`).
  - `alembic/` baseline que refleja el schema actual (sin cambios destructivos).
  - `tests/` unit/integration/contract/security.
- Docker:
  - `Dockerfile` multi-stage, non-root, healthcheck.
  - `compose.yaml` con `db`, `api`, `migrate`; `redis` y `worker` bajo `profiles: ["scale"]`.
  - Docker secrets para password de DB, JWT y URL interna; bootstrap con
    `python -m app.cli init-env` (sin secretos en el repo).
  - PostgreSQL 17 con volumen; DB no expuesta en prod.
- CI:
  - lint, type, tests, OpenAPI diff, `pip-audit`, Trivy, secret scanning.
  - build de imagen y smoke test.
- Contrato base:
  - `/api/v1/health`, `/api/v1/ready`.
  - modelo de error RFC 7807 + `code`.
  - paginación, dinero, request_id.
- **P0 gate:**
  - SEC-01 `promoteToAdmin` sin auth → deshabilitar o proteger.
  - TEN-01/TEN-02 pedido público → corregir tenant/precios o deshabilitar endpoint.
  - TEN-03/TEN-04/TEN-05 venta/stock por ID → filtro tenant + validación.
  - SEC-02 cifrado → AEAD + clave obligatoria + migración de certs.
  - Opcional: TEN-06, AUT-02/AUT-03 (si no se corrige, documentar y bloquear en la API).

**Criterios de salida:**

- `docker compose up` levanta db+api+migrate; `--profile scale` agrega redis+worker; `/health` y `/ready` OK.
- Alembic baseline aplica sobre una copia de staging sin cambios.
- CI verde; imagen escaneada sin críticos.
- P0 corregidos o explícitamente deshabilitados con test que lo demuestra.
- ADRs firmados.

**Riesgos:**

- Baseline Alembic incorrecto por nombres PascalCase/camelCase → test de reflexión y comparación de schema.
- Mezclar `db push` de Prisma con Alembic en la misma DB → regla de `stamp` y ownership.

---

### F1 — Auth standalone + tenancy + reads (2 iteraciones)

**Objetivo:** que la API sea usable sola: login, refresh, tenancy y lectura de productos, sin depender de Next.

**Entregables:**

- `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`.
- Access JWT 15 min; refresh opaco 30 días, hash en `RefreshToken`, rotación y detección de replay.
- Cookies `httpOnly` + CSRF double-submit para refresh/logout.
- Rate limit de login (memoria por defecto; Redis opcional).
- Contexto de request: `user_id`, `business_id`, `role`, `request_id`.
- Endpoints:
  - `GET /businesses/me`.
  - `GET /businesses/me/entitlements`.
  - `GET /products`, `GET /products/{id}`.
- Repositorios con filtro tenant obligatorio.
- `seed-dev` para crear tenant/usuario/producto sin depender de Prisma seed.
- Tests: login, password inválida, rate limit, refresh/rotación, CSRF, `/me`, products tenant-scoped, cross-tenant 404.
- Sin Redis, sin worker y sin tocar el front.

**Criterios de salida:**

- `docker compose up` + `seed-dev` + login por `/docs` o curl.
- Un tenant A no puede leer un producto de B (404).
- Tokens expiran/rotan; refresh replay revoca la familia.
- p95 < 150 ms para reads.
- Suite de integración verde contra PostgreSQL.

**Riesgos:**

- Compatibilidad de hashes bcrypt existentes → test con un hash real.
- CSRF/cookies mal configuradas → tests de refresh sin header (403) y con header (200).
- Plan cacheado stale → cache con TTL + invalidación por versión.

---

### F2 — Catálogo e inventario (3 iteraciones)

**Objetivo:** mover productos, clasificación, proveedores y stock; primer módulo con escrituras.

**Entregables:**

- Endpoints:
  - `GET/POST /products`, `GET/PATCH/DELETE /products/{id}`.
  - `GET /products/lookup?code=...&barcode=...`.
  - `GET /products/prices?ids=...`.
  - `PATCH /products/{id}/catalog-visibility`.
  - `GET/POST/PATCH/DELETE /categories`, `/subcategories`, `/brands`, `/suppliers`.
  - `GET /suppliers/{id}/excel-mapping`, `PUT /suppliers/{id}/excel-mapping`.
  - `POST /products/bulk/preview`, `POST /products/bulk`, `POST /products/bulk/prices`, `POST /products/bulk/amounts`.
  - `GET /inventory/movements`, `POST /inventory/adjustments`.
- Ownership: `Product`, `ProductImage`, `Category`, `Subcategory`, `Brand`, `Supplier`, `StockMovement`.
- Reglas:
  - Código único por tenant (nuevo constraint o validación + índice).
  - Stock nunca negativo salvo feature.
  - `StockMovement` en la misma tx que el cambio.
  - Imágenes: URLs firmadas (o metadata; Storage sigue externo).
- Fachada Next: `createProduct`, `updateProduct`, `deleteProduct`, `getProducts*`, `brands`, `categories`, `subcategories`, `suppliers`, bulk.
- Cutover: read 100% canary → write 10% → 50% → 100%.

**Criterios de salida:**

- Producto creado/editado/borrado por API; stock con movimiento.
- Importación masiva con preview y errores por fila.
- Shadow diff de lecturas = 0.
- Rollback probado.

**Estado F2 (2026-11-30):** implementado catálogo completo de API: product
CRUD, stock adjustments, categorías/marcas/subcategorías/proveedores, imágenes
por URL, lookup/precios, visibilidad de catálogo, bulk preview/import/precios/
stock, inventario con movimientos, `AuditEvent` y límites. Pendiente fachada
Next/cutover y parseo binario de Excel (el bulk recibe filas JSON).

**Riesgos:**

- Código de producto duplicado en datos históricos → informe de duplicados antes de constraint.
- Precio de venta calculado diferente → tests dorados con `price/gain/salePrice`.

---

### F3 — Ventas core (4 iteraciones)

**Objetivo:** mover el corazón del negocio sin fiscal, con precios server-side e idempotencia.

**Entregables:**

- Endpoints:
  - `POST /sales/quote` (carrito → precios/subtotales/total; TTL corto).
  - `POST /sales` (procesar venta; `Idempotency-Key`).
  - `GET /sales`, `GET /sales/{id}`.
  - `PATCH /sales/{id}` (edición con versión).
  - `DELETE /sales/{id}` (política).
  - `POST /sales/{id}/returns`.
  - `GET /sales/{id}/history`.
  - `GET /sales/sellers`.
  - `POST /quotations` (presupuestos).
- Ownership: `Order`, `OrderItem`, `OrderUpdate`, `SaleReturn`, `SaleReturnItem`.
- Reglas:
  - Precios/totales recalculados; el cliente no envía importes.
  - Caja abierta obligatoria.
  - Stock atómico y tenant-scoped.
  - Pago dividido; movimientos de caja vía `cash` service.
  - Devolución con lock de orden y topes.
  - Edición: sólo ADMIN/SUPER; no si facturada; no romper devoluciones (prohibir delete/recreate de items referenciados; crear versión nueva o bloquear).
  - Borrado: soft delete/auditoría; no si pagada/facturada.
- Fiscal:
  - En F3, ventas **sin CAE**. Las ventas con CAE siguen por la action vieja hasta F6.
  - `sales` define un `FiscalPort` no-op/feature flag para F6.
- Fachada Next: `processSaleAction`, `processReturnAction`, `updateOrderAction`, `deleteOrderAction`, `getSalesAction`, `getSaleByIdAction`, `getSaleHistoryAction`, `getUniqueSellersAction`, `createBudgetAction`.
- Tests:
  - Dorados: mismos inputs que `processSaleAction` → mismos outputs (sin CAE).
  - Propiedad: suma items = total; stock antes/después; caja.
  - Idempotencia: mismo key/payload → misma orden; payload distinto → 409.
  - Tenant: producto de B → 404/422.
  - Concurrencia: dos ventas simultáneas no dejan stock negativo.

**Criterios de salida:**

- Venta no fiscal end-to-end desde UI → Next → API.
- Cero drift de stock/caja en shadow.
- Rollback inmediato a action vieja.
- No se expone `POST /sales` con CAE hasta F6.

**Riesgos:**

- Diferencias de redondeo/descuento → Decimal + tests.
- Edición de ventas con devoluciones → bloquear o migrar items con IDs estables.
- Performance de transacción → medir con 20–50 items.

**Estado F3 (2026-11-30):** implementado quote, venta idempotente, listado/
detalle/historial/receipt, sellers, edición/borrado con reversión de stock/caja,
devoluciones manuales idempotentes y presupuestos. 46 tests verdes. Pendiente
fachada Next/cutover y notas de crédito/fiscal (F6).

---

### F4 — Caja (2 iteraciones)

**Objetivo:** cajas, sesiones, movimientos y Z-report.

**Entregables:**

- Endpoints:
  - `GET/POST /cashboxes`, `PATCH/DELETE /cashboxes/{id}`.
  - `GET /cash-sessions/active`, `POST /cash-sessions`, `POST /cash-sessions/{id}/close`.
  - `GET /cashboxes/{id}/sessions`.
  - `GET /cash-movements`, `POST /cash-movements`.
  - `GET /cash-sessions/{id}/z-report`.
- Ownership: `CashBox`, `CashboxSession`, `CashMovement`.
- Reglas:
  - Una sesión OPEN por usuario; caja asignada; límite/feature multi-caja.
  - Z-report inmutable; no sobrescribir `CashBox.total` sin historial.
  - Movimiento manual con tipo/motivo; idempotente.
- Integración: `sales` y `clients` llaman a `cash` service para movimientos.
- Fachada Next: `cashbox.ts`, `movements.ts`, `updateBusinessBalance`.
- Tests: apertura/cierre concurrente, Z-report vs viejo, timezone, totales.

**Criterios de salida:**

- Venta y devolución crean movimientos por API.
- Z-report coincide con el actual para 10 sesiones de prueba.
- Arqueo/diferencia auditados.

---

### F5 — Clientes, ledger y pagos (3 iteraciones)

**Objetivo:** clientes, saldo, ventas impagas, pagos idempotentes y edición de items.

**Entregables:**

- Endpoints:
  - `GET/POST /clients`, `GET/PATCH/DELETE /clients/{id}`.
  - `GET /clients/{id}/balance`, `POST /clients/{id}/balance-adjustments` (con motivo).
  - `GET/POST /unpaid-orders`, `GET/PATCH /unpaid-orders/{id}`.
  - `POST /unpaid-orders/{id}/payments` (`Idempotency-Key`).
  - `POST /unpaid-orders/{id}/cancel`.
  - `PATCH /unpaid-orders/{id}/discount`.
  - `POST/DELETE /unpaid-orders/{id}/items`, `PATCH /unpaid-orders/{id}/items/{itemId}`.
  - `GET /clients/{id}/unpaid-orders`.
- Ownership: `Client`, `LedgerEntry` (nuevo), `Order` (sales).
- Reglas:
  - Documento fiscal único por tenant.
  - Saldo con historial (`LedgerEntry`), no update arbitrario.
  - Pago: lock de orden, no overpayment, idempotencia durable, pesos enteros.
  - Cancelación: revertir stock/balance/ranking; no si hay pagos.
- Fiscal: payment voucher se integra en F6; en F5 se registra el pago y se deja `NOT_REQUIRED`.
- Fachada Next: `clients.ts`, `ledger/index.ts`, `unpaid-orders.ts`.
- Tests: replay de pago, concurrencia, overpayment, cancelación, balance.

**Criterios de salida:**

- Pago duplicado no duplica movimiento ni saldo.
- Balance reconcilia con movimientos.
- Venta impaga y pago end-to-end.

**Estado F4 (2026-11-30):** implementado CRUD de cajas, listado de sesiones,
apertura/cierre, Z-Report persistido, movimientos manuales/listado, bloqueo de
borrado con historial y arqueo por denominaciones dentro de `zReport` JSONB.
No hay tabla `CashCount`; el cierre masivo no se implementó porque no existe en
el AS-IS y requiere una política operativa explícita.

**Estado F5 (2026-11-30):** implementado CRUD de clientes, `LedgerEntry`,
ajustes de saldo, historial/reconciliación, ventas impagas, edición de
ítems/descuento, cancelación y pagos idempotentes. Los pagos crean
`CashMovement` + `PaymentVoucher` (`NOT_REQUIRED` para Remito; `PENDING` para
factura). Migración `0005_client_ledger`: tabla `LedgerEntry`, backfill
`OPENING` para 376 clientes con saldo y índice único parcial de documento
fiscal por tenant (0 duplicados en datos actuales). Migración
`0006_numeric_money`: `Client.balance` y las tres columnas monetarias del ledger
pasan a `NUMERIC(38,26)`; validado sin diferencias > 1e-6, con 82 diferencias de
representación float y máximo 4,7e-9 respecto de la fuente legacy, sin pérdida de
centavos. Prisma legacy pudo leer y escribir la columna numérica como número en
pruebas de humo; el schema Prisma sigue declarando `Float` y debería alinearse a
Decimal en el cutover.

---

### F6 — Fiscal / ARCA (3 iteraciones)

**Objetivo:** mover facturación electrónica, notas de crédito y comprobantes de pago.

**Entregables:**

- Endpoints:
  - `GET/PUT /fiscal/config`.
  - `POST /fiscal/certificates`, `GET /fiscal/certificates/status`.
  - `GET/PUT /fiscal/points-of-sale`.
  - `POST /fiscal/invoices` (`Idempotency-Key`).
  - `POST /fiscal/credit-notes` (`Idempotency-Key`).
  - `GET /fiscal/vouchers/{id}`, `GET /fiscal/vouchers/{id}/status`.
  - `POST /fiscal/payments/{cashMovementId}/voucher`, `POST .../retry`, `GET .../status`, `POST .../reconcile`.
- Ownership: `PaymentVoucher`, `PaymentVoucherAttempt`, `AuthorizedFiscalSnapshotGrant`; escritura de campos ARCA de `Business` vía `tenancy`.
- Integración:
  - Cliente ARCA/Cloud Function con timeout, retry, circuit breaker.
  - State machine PENDING/AUTHORIZED/REJECTED/UNKNOWN + conciliación.
  - Sandbox obligatorio en tests.
- Seguridad:
  - AEAD + KMS; key rotation; nunca loguear cert/key.
  - Permisos `fiscal:issue`; feature `hasAfipBilling`.
- Fachada Next: `afip.ts`, `arca.ts`, `generate-certs.ts`, `voucher.ts`, `sales/credit-note.ts`, `payment-voucher.ts`.
- Cutover: primero configuración/lectura, luego emisión canary, luego 100%.

**Criterios de salida:**

- Factura sandbox con CAE; NC; payment voucher; reconciliación.
- Idempotencia: reintento no duplica comprobante.
- Timeout de ARCA no deja estado inconsistente; conciliación disponible.
- Certificados migrados y descifrables con la nueva clave.

**Riesgos:**

- Diferencias de numeración/POS → preflight y locks.
- Respuestas inciertas → no reintentar a ciegas; reconciliar.
- Regulación → revisión con contador/experto fiscal.

**Estado F6 (2026-11-30):** implementados configuración, puntos de venta,
`POST/DELETE /fiscal/certificates` con validación X.509 y cifrado AES-GCM
(cert/key nunca se devuelven), facturas, notas de crédito y emisión/retry de
payment vouchers. La API usa un `ArcaProvider` desacoplado: `mock` para tests y
`http` para el gateway ARCA configurable (`ARCA_API_URL`, `ARCA_API_KEY`,
`ARCA_ACCESS_TOKEN`, URLs y clave de compatibilidad). Se persisten CAE,
snapshot fiscal y QR data. Pendiente operativo: configurar el gateway real y
la conciliación automática ante timeout; `mock` está bloqueado en producción.

---

### F7 — Catálogo público y pedidos (2 iteraciones)

**Objetivo:** mover el canal público con tenant/precios seguros.

**Entregables:**

- Endpoints:
  - `GET /public/businesses/{slug}`.
  - `GET /public/businesses/{slug}/catalog`.
  - `GET /public/businesses/{slug}/products/{id}`.
  - `POST /public/businesses/{slug}/orders`.
- Reglas:
  - Tenant desde slug; nunca desde body.
  - Precios/stock server-side; productos del tenant.
  - Cliente por tenant; documento fiscal único por tenant.
  - `hasPublicCatalog`; rate limit distribuido; anti-abuso.
  - No descuenta stock hasta confirmar.
- Fachada Next: `catalog.ts`, `public-orders.ts`.
- Tests: cross-tenant, precio manipulado, rate limit, producto no público.

**Criterios de salida:**

- Pedido público válido; intento cross-tenant falla.
- Precio distinto al catálogo → rechazado.
- Rate limit por IP/slug.

**Estado F7 (2026-11-30):** implementados business/catálogo/producto y pedido
público. Tenant desde slug, feature `hasPublicCatalog`, precios server-side,
cross-tenant 404 y rate limit por IP/slug. El pedido queda `pendiente`, no
descuenta stock ni actualiza saldo. Rate limit distribuido real queda para
Redis/worker; hoy usa el limiter existente. Fachada Next/cutover pendiente.

---

### F8 — Reportes (2 iteraciones)

**Objetivo:** reportes y exports con timezone y performance.

**Entregables:**

- Endpoints:
  - `GET /reports/daily`, `GET /reports/period`.
  - `GET /reports/rankings`.
  - `GET /reports/stock`.
  - `GET /reports/cash-movements`.
  - `POST /reports/export` (CSV/XLSX/PDF) o `GET ...?format=`.
- Reglas:
  - Timezone del negocio.
  - Ventas pagas, devoluciones no rechazadas, NC autorizadas.
  - Read models/vistas; índices; paginación.
- Fachada Next: `getDailyReportAction`, `getProductRankingsAction`, `getFilteredMovements`.
- Tests: comparar totales con el AS-IS para 3 tenants y 3 períodos.

**Criterios de salida:**

- Números idénticos al AS-IS (dentro de centavos).
- p95 < 2 s para períodos normales.
- Export no bloquea la request (job + descarga).

**Estado F8 (2026-11-30):** implementados daily, period, rankings, stock,
cash-movements y export CSV. Usa timezone del negocio con fallback UTC,
ventas pagas, devoluciones por fecha y las reglas AS-IS (manual PENDING/
AUTHORIZED, NC AUTHORIZED). Daily/period incluyen `stockMovementCount` y
`stockActivity` ins/outs; cash-movements incluye total; rankings incluye
code/price. Pendiente: paridad exacta contra el AS-IS en 3 tenants/períodos,
read models/índices, XLSX/PDF y export asíncrono con job.

---

### F9 — Usuarios, planes e identidad avanzada (3 iteraciones)

**Objetivo:** cubrir el gap de ABM, features/planes y migrar la autenticación.

**Entregables:**

- Identidad:
  - `GET/POST /users`, `GET/PATCH/DELETE /users/{id}`.
  - `POST /users/invite`, `POST /invitations/{token}/accept`.
  - `PATCH /users/{id}/role`, `PATCH /users/{id}/cashbox`.
  - `POST /users/{id}/reset-password`.
  - `GET /users/{id}/sessions`, `DELETE /users/{id}/sessions/{sid}`.
  - `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`.
  - `POST /auth/mfa/enroll`, `POST /auth/mfa/verify`.
- Tenancy/admin:
  - `GET/POST/PATCH/DELETE /admin/plans`.
  - `GET/PUT /admin/businesses/{id}/entitlements`.
  - `GET /admin/businesses`, `GET/PATCH /admin/businesses/{id}`.
  - `PATCH /admin/businesses/{id}/status`.
  - `POST /admin/businesses/{id}/payments`.
  - `POST /admin/users/{id}/promote`.
  - `GET /admin/audit-events`.
- Identidad avanzada:
  - RBAC/permisos granulares, invitaciones, MFA, revocación de sesiones.
  - Argon2id, verificación de email, OIDC opcional.
  - Si aparece un segundo verificador, migrar tokens a RS256/EdDSA.
- Fachada Next: nuevo módulo de usuarios/planes; `superadmin.ts`; `business.ts`.
- Tests: permisos, último ADMIN, cross-tenant, invitación expirada, refresh replay, MFA.

**Criterios de salida:**

- ADMIN crea/edita/desactiva usuarios de su negocio.
- No puede crear SUPER_ADMIN ni tocar otro tenant.
- Plan CRUD y overrides con auditoría.
- Login sigue siendo de FastAPI; NextAuth se retira o adapta al migrar el front.
- `promoteToAdmin` reemplazado por endpoint auditado.

**Estado F9 (2026-11-30):** migración `0007_f9_identity_rbac`. Implementados
registro público `PENDING`, login bloqueado hasta aprobación, approve/reject/
disable/enable, revocación de sesiones, RBAC granular (`Role`, `Permission`,
`RolePermission`, `UserRoleAssignment`), roles/permisos, asignación a usuarios,
OIDC API-owned, overrides por negocio, historial `BusinessPayment`, planes,
negocios, promote y audit-events. Se mantiene `User.role` por compatibilidad.
Invitaciones y MFA quedaron out of scope por decisión de producto. La
notificación de aprobación por email sigue OOS (`notification_pending`).

---

### F10 — Decommission y hardening (2 iteraciones)

**Objetivo:** retirar la deuda, cerrar la migración y dejar operación estable.

**Entregables:**

- Eliminar Server Actions migradas y API routes duplicadas.
- Eliminar Prisma para tablas owned por API; dejar sólo lo mínimo o retirarlo.
- Limpiar flags y código muerto.
- Migraciones contract finales (renombrar/dropear con backups).
- Pentest externo o revisión de seguridad completa.
- Prueba de restore/DR; runbooks.
- Load test final; tuning de índices/pool.
- Documentación actualizada (OpenAPI, ADRs, operación).

**Criterios de salida:**

- 100% de dominios migrados o explícitamente retirados.
- Sin dual-write ni flags de transición.
- Pentest sin críticos/altos abiertos.
- Restore probado < 4 h (objetivo).
- 99.9% disponibilidad en staging durante 2 semanas.

---

## 5. Matriz de compatibilidad por fase

| Módulo | Read API | Write API | Fachada Next | Owner de tablas | Fase |
|---|---|---|---|---|---|
| Health | F0 | — | — | — | F0 |
| Auth context | F1 | F9 | NextAuth hasta migrar el front | `identity` | F1/F9 |
| Business/config | F1 | F1 (config) | `business-config.ts` | `tenancy` | F1 |
| Entitlements/planes | F1 (read) | F9 (CRUD) | `plan.ts`, `superadmin.ts` | `tenancy` | F1/F9 |
| Products | F2 | F2 | `stock/*` | `catalog` | F2 |
| Stock | F2 | F2 | `stock/*` | `inventory` | F2 |
| Sales | F3 | F3 | `sales/*` | `sales` | F3 |
| Returns | F3 | F3 | `sales/process.ts` | `sales` | F3 |
| Cash | F4 | F4 | `cashbox.ts` | `cash` | F4 |
| Clients | F5 | F5 | `clients.ts` | `clients` | F5 |
| Ledger/payments | F5 | F5 | `ledger/*`, `unpaid-orders.ts` | `clients` | F5 |
| Fiscal | F6 | F6 | `afip.ts`, `arca.ts` | `fiscal` | F6 |
| Public | F7 | F7 | `catalog.ts`, `public-orders.ts` | `public` (usa otros) | F7 |
| Reports | F8 | F8 (exports) | `sales/history.ts` | `reporting` | F8 |
| Users | F9 | F9 | nuevo | `identity` | F9 |
| Admin/plans | F9 | F9 | `superadmin.ts` | `admin`/`tenancy` | F9 |
| Realtime | F0 (puerto) | F6 (outbox) | Pusher | `notifications` | F0/F6 |
| Files | F0 (puerto) | F9 | Firebase | `files` | F9 |

---

## 6. Estrategia de cutover

### 6.1 Pre-cutover (por módulo)

- [ ] OpenAPI congelado para el módulo.
- [ ] Tests de contrato, integración, tenant, idempotencia y performance verdes.
- [ ] Shadow read comparado durante ≥ 1 semana sin diferencias.
- [ ] Load test con 2× el tráfico p95.
- [ ] Security review del módulo (authz matrix, tenant matrix, logs).
- [ ] Runbook de rollback escrito y ensayado.
- [ ] Feature flag por tenant y por operación.

### 6.2 Canary

1. Tenant interno (o de pruebas) con write flag ON.
2. Monitoreo 3–5 días: errores, latencia, drift, quejas.
3. Si OK: 10% de tenants → 50% → 100%.
4. Si falla: flag OFF; la action vieja sigue operativa; reconciliar writes.

### 6.3 Criterios de rollback

| Señal | Umbral |
|---|---|
| Error rate del módulo | > 2% en 5 min |
| p95 | > 2× baseline durante 10 min |
| Drift de stock/caja | Cualquier diferencia no explicada |
| Acceso cross-tenant | Cualquier evidencia |
| Fallo fiscal | Cualquier comprobante duplicado o estado inconsistente |
| Queja operativa | Bloqueo de caja/venta en tenant canary |

### 6.4 Reconciliación

- Job diario que compara:
  - suma de `OrderItem.subTotal` vs `Order.total` (ventas nuevas).
  - stock actual vs stock inicial + movimientos (por producto).
  - `Client.balance` vs `LedgerEntry`/pagos.
  - `CashBox.total` vs movimientos de la sesión.
- Alertas si drift > 0.
- Informe de diferencias por tenant.

---

## 7. Estrategia de pruebas

| Tipo | Herramienta | Qué cubre |
|---|---|---|
| Unit | pytest | Servicios, reglas, money, time, policies |
| Integración | pytest + Testcontainers PostgreSQL | Repositorios, transacciones, locks, constraints |
| Contrato | Schemathesis / OpenAPI | Requests/responses, códigos, schemas |
| Seguridad | pytest + matriz authz/tenant | Cross-tenant, roles, features, tokens |
| Propiedad | Hypothesis | Suma de items, stock, redondeo, pagos |
| E2E | Playwright (UI existente) | Flujo real venta/caja/pago |
| Carga | k6/Locust | p95, concurrencia, pool |
| Caos | toxiproxy/fault injection | Timeout ARCA, DB lenta, Redis caído |
| Regresión | Golden files del AS-IS | Mismos inputs → mismos outputs |

**Regla:** ningún módulo se cutover sin tests de tenant + invariantes + idempotencia.

---

## 8. Seguridad por fase

| Fase | Foco |
|---|---|
| F0 | Threat model, ASVS baseline, secretos, cifrado, CI security, P0 |
| F1 | Auth propia, cookies/CSRF, rotación de refresh, tenant context |
| F2 | Tenant isolation, mass assignment, uploads |
| F3 | Integridad financiera, idempotencia, locks, precios server-side |
| F4 | Caja, concurrencia, auditoría de ajustes |
| F5 | Pagos, overpayment, balance, PII |
| F6 | Fiscal, certificados, KMS, no repudio, conciliación |
| F7 | Público, rate limit, anti-abuso, SSRF, PII |
| F8 | Reportes, autorización por rol, exports |
| F9 | RBAC, invitaciones, MFA, sesiones, admin audit |
| F10 | Pentest, DR, retención, borrado |

---

## 9. Docker y operación

### 9.1 Servicios de desarrollo

```yaml
services:
  db:
    image: postgres:17-alpine
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck: pg_isready
  migrate:
    build: .
    command: alembic upgrade head
    depends_on: [db]
  api:
    build: .
    depends_on: [db, migrate]
    ports: ["8000:8000"]
    healthcheck: python /api/v1/health
  redis:
    image: redis:7-alpine
    profiles: ["scale"]
  worker:
    build: .
    profiles: ["scale"]
    command: arq app.worker.WorkerSettings
    depends_on: [db, redis]
```

El default es `db + migrate + api`. Redis/worker no son requisitos del primer approach.

### 9.2 Reglas

- DB **no** publica `5432` en producción; sólo red interna.
- API no corre como root; usuario sin privilegios.
- Imágenes pinneadas por digest; SBOM; escaneo.
- Secretos por `docker secret`/KMS; no en `.env` de producción.
- Migraciones en job separado, nunca en el entrypoint de la API.
- Backups: `pg_dump` diario + WAL/PITR; restore probado.
- Health/readiness diferenciados (DB; Redis/worker sólo si están configurados).
- Límites de CPU/memoria; logging driver con rotación.

### 9.3 CI/CD

1. Lint/format/type.
2. Unit + integration.
3. OpenAPI diff + contract.
4. Security (pip-audit, Trivy, secret scan, SAST).
5. Build image + SBOM + sign.
6. Deploy staging + smoke + migrations.
7. Canary + promote.

---

## 10. Riesgos del roadmap

| Riesgo | Mitigación |
|---|---|
| El equipo subestima F3 (ventas) | Buffer de 1 iteración; golden tests; no agregar features. |
| Auth mal diseñada | Tests de rotación/replay y cookies; revisión de seguridad en F1. |
| Prisma y SQLAlchemy divergen | Un owner por tabla; baseline; schema diff en CI. |
| AFIP bloquea F6 | Sandbox desde F0; contrato con Cloud Function; conciliación. |
| Scope creep | Backlog separado; v1 congelado. |
| Falta de QA | Tests automatizados + tenant canary + revisión funcional semanal. |
| Deuda de datos (Float, duplicados) | F0 informes; F2/F5 backfill; F10 contract. |

---

## 11. Backlog inmediato (F0)

1. ADR-001 auth propia (cerrada).
2. ADR-002 DB/ownership.
3. ADR-006 dinero.
4. Crear `pos-api/` con FastAPI + health + settings + logging + errors.
5. Dockerfile + compose db/api/migrate (+ `scale` redis/worker).
6. Alembic baseline.
7. CI mínimo (ruff, mypy, pytest, pip-audit, Trivy).
8. Threat model + checklist ASVS.
9. Corregir/deshabilitar SEC-01, TEN-01..05, SEC-02.
10. Definir contrato de error/paginación/dinero/request_id.
11. Test de humo: API `/auth/login` + `/auth/me` + products read con `seed-dev`.
12. Documento de operación (runbook) inicial.

---

## 12. Definición de “fase terminada”

Una fase termina cuando:

- Entregables mergeados y desplegados en staging.
- Tests verdes y cobertura de invariantes.
- Flag de cutover probado en canary.
- Rollback ensayado.
- Métricas/logs/trazas visibles.
- Documentación y ADRs actualizados.
- Revisión de seguridad del módulo.
- No hay P0/P1 abiertos del módulo.
