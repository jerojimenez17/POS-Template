# 01 — Arquitectura funcional del AS-IS

> Relevamiento de las Server Actions, autenticación, autorización, multi-tenancy, transacciones y efectos secundarios del sistema actual.  
> **Método:** lectura de los 39 archivos de `src/actions` (119 exports, ~8.678 líneas), `auth.ts`, `auth.config.ts`, `src/proxy.ts`, `src/lib/*`, `src/lib/server/*`, `prisma/schema.prisma`, `src/types/plan.ts` y los servicios fiscales.  
> **Fecha:** 2026-11-30.  
> **Evidencia:** se cita `archivo:línea` en los hallazgos.

---

## 1. Resumen ejecutivo

El sistema es un SaaS multi-tenant para comercios argentinos. La UI (Next.js App Router) llama **Server Actions**; cada action resuelve autenticación con `auth()`, aplica gates de plan/estado, escribe con Prisma en una transacción y luego dispara efectos secundarios: `revalidateTag`, Pusher, impresión o llamadas a ARCA/AFIP.

### 1.1 Topología actual

```mermaid
flowchart LR
    subgraph Browser
        RSC[React Server Components]
        CC[Client Components]
        PUSHER_C[Pusher JS]
    end

    subgraph Next["Next.js 16 (App Router)"]
        MW[Middleware / proxy.ts]
        SA[Server Actions<br/>119 exports]
        AUTH[NextAuth v5<br/>JWT session]
        API[API Routes<br/>/api/auth, /api/clients, /api/unpaid-orders]
    end

    subgraph Data
        PG[(PostgreSQL<br/>Prisma 6)]
    end

    subgraph External
        PS[Pusher Channels]
        FB[Firebase Storage]
        AFIP[Cloud Function<br/>ARCA/AFIP]
    end

    RSC --> SA
    CC --> SA
    CC --> API
    SA --> AUTH
    SA --> PG
    SA --> PS
    SA --> AFIP
    API --> PG
    AUTH --> PG
    PUSHER_C --> PS
    CC --> FB
    AFIP --> ARCA[(ARCA WS)]
```

### 1.2 Lo que hay que preservar y lo que hay que cambiar

| Preservar | Cambiar |
|---|---|
| Reglas de negocio: caja abierta para vender, stock, límites de plan, estados de orden, ciclo fiscal. | Confianza en IDs/precios/totales enviados por el cliente. |
| Transaccionalidad de venta, devolución, pago y nota de crédito. | Filtros de tenant ausentes en updates por ID. |
| Idempotencia de pagos y notas de crédito (bien implementada). | Idempotencia ausente en ventas y movimientos de caja. |
| Contrato `ActionResult` hacia la UI. | Contratos heterogéneos y errores mezclados. |
| Realtime y revalidación de cache. | Efectos secundarios dentro de la request y canales públicos. |

---

## 2. Ciclo de vida de una Server Action

```mermaid
sequenceDiagram
    actor U as Usuario
    participant C as Client Component
    participant SA as Server Action
    participant A as auth()
    participant G as Gates
    participant DB as Prisma/PostgreSQL
    participant P as Pusher
    participant N as Next Cache

    U->>C: Interactúa
    C->>SA: invoke(action, payload)
    SA->>A: auth() → session JWT
    A-->>SA: user + businessId + role + business.features
    SA->>G: assertWritePermission / requireFeature / assertLimit
    G-->>SA: ok | { error, code }
    SA->>SA: validación (Zod o manual)
    SA->>DB: $transaction(...)
    DB-->>SA: resultado
    SA->>P: trigger(channel, event)
    SA->>N: revalidateTag(...)
    SA-->>C: { success, data } | { error, code }
    C-->>U: toast + refresh
```

### 2.1 Patrón típico

```ts
"use server";
const session = await auth();
const businessId = session?.user?.businessId;
if (!businessId) return { error: "No autorizado" };
const permission = await assertWritePermission();
if (!permission.success) return { error: permission.error, code: permission.code };
// validación + transacción + efectos
```

### 2.2 Excepciones al patrón

- Acciones públicas (`catalog.ts`, `public-orders.ts`, `business.getBusinessBySlug`).
- Acciones de superadmin que sólo chequean `role`.
- Acciones legacy que aceptan `businessId` por parámetro y a veces lo validan (`unpaid-orders.ts`, `arca.ts`, `shortcuts.ts`) y a veces no (`orders.ts`).
- Acciones de sólo lectura que devuelven arrays/objetos crudos en vez de `ActionResult`.

---

## 3. Autenticación (AuthN)

### 3.1 Stack

| Componente | Implementación | Evidencia |
|---|---|---|
| Framework | NextAuth.js v5 (Auth.js) | `auth.ts` |
| Adaptador | `@auth/prisma-adapter` | `auth.ts:3,114` |
| Estrategia | JWT (`session.strategy = "jwt"`) | `auth.ts:115` |
| Credenciales | Email + password con `bcryptjs` | `auth.ts:119-133` |
| OAuth | Google, GitHub, Facebook | `auth.config.ts:1-19` |
| Edge | `src/auth.edge.ts` + `src/proxy.ts` | middleware |
| Páginas | `/auth/login`, `/auth/register`, `/auth/error` | `auth.ts:14-17` |

### 3.2 Flujo

1. El usuario se autentica por credenciales u OAuth.
2. `jwt` callback busca el usuario en DB con `business` y `planDefinition` **en cada request** (`auth.ts:74-112`).
3. El token se enriquece con `role`, `businessId`, `businessName`, `businessSlug`, `image`, `business.accountStatus` y `business.features`.
4. `session` callback copia esos campos a `session.user` (`auth.ts:58-73`).
5. `src/proxy.ts` protege rutas: todo requiere login salvo `/`, `/auth/*`, `/api/auth`, `/api/catalog` y cualquier path que contenga `/catalogo`.
6. Las actions vuelven a llamar `auth()`; no hay un contexto de request compartido entre action y middleware.

### 3.3 Hallazgos de autenticación

| ID | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| AUTH-01 | El `jwt` callback pega a DB en **cada request** para reconstruir rol, negocio y plan. | `auth.ts:74-112` | Latencia y carga; el token no es autosuficiente. |
| AUTH-02 | `signIn` de credenciales devuelve `true` aunque `emailVerified` sea falsy. | `auth.ts:51-56` | No se exige verificación de email. |
| AUTH-03 | OAuth con `allowDangerousEmailAccountLinking: true`. | `auth.config.ts:16` | Riesgo de vinculación de cuentas por email. |
| AUTH-04 | No hay rate limit ni lockout en login. | No existe en `auth.ts` | Fuerza bruta / credential stuffing. |
| AUTH-05 | No hay MFA, reset de password, verificación de email ni revocación de sesiones. | No hay actions de auth | Gap de producto y seguridad. |
| AUTH-06 | No existe ABM de usuarios. `RegisterSchema` y `BusinessUserSchema` están definidos pero no se usan en actions. | `src/schemas/index.ts`; búsqueda sin resultados | Un ADMIN no puede crear/editar vendedores. |
| AUTH-07 | El middleware trata como público cualquier path que **contenga** `/catalogo`. | `src/proxy.ts:11,21-23` | Bypass potencial de auth en rutas internas con ese substring. |
| AUTH-08 | Los canales de Pusher son públicos (`orders-{businessId}`, `movements-{businessId}`), sin `authEndpoint` ni canales `private-`. | `src/lib/pusher-client.ts:3-8`; `PeriodicReport.tsx:97`; `CashRegister.tsx:172` | Cualquier cliente que conozca el `businessId` puede suscribirse a eventos. |

---

## 4. Autorización (AuthZ)

### 4.1 Roles

| Rol | Alcance | Uso actual |
|---|---|---|
| `SUPER_ADMIN` | Global, gestiona negocios y planes | `superadmin.ts`, `business.ts`, `superadmin` pages |
| `ADMIN` | Su negocio; configura ARCA, cajas, usuarios (no implementado) | `cashbox.ts`, `arca.ts`, `business-print-settings.ts` |
| `USER` | Vendedor/operador; ventas y caja | `processSaleAction`, `openSession`, etc. |

No hay permisos granulares: el rol se chequea con comparaciones ad-hoc (`role !== "ADMIN"`, `role === "SUPER_ADMIN"`, etc.).

### 4.2 Gates

| Gate | Qué valida | Evidencia |
|---|---|---|
| `assertWritePermission` | Sesión + negocio no `MOROSO`. | `src/lib/auth-gates.ts:12-25` |
| `requireFeature` | `assertWritePermission` + feature booleana del plan. | `src/lib/auth-gates.ts:36-55` |
| `assertLimit` | `assertWritePermission` + límite numérico. | `src/lib/auth-gates.ts:65-87` |
| `checkLimit` | Límite numérico, lanza error. | `src/lib/plan-resolver.ts:114-128` |
| `checkDailyLimit` | Cuota diaria (DEMO). | `src/lib/daily-limits.ts:16-29` |

**Hallazgo:** `assertWritePermission` sólo bloquea `MOROSO`, no `DESACTIVADO` (`src/lib/auth-gates.ts:20`). Un negocio desactivado con sesión válida puede seguir escribiendo si no pasa por otro control.

### 4.3 Planes y features

La fuente de verdad es `PlanDefinition` (`prisma/schema.prisma:680-693`) con `features` y `limits` JSON. `getEffectivePlan` resuelve el plan, auto-baja `DEMO` a `BASIC` si el trial expiró y cae a defaults de `BASIC` si no hay `PlanDefinition` (`src/lib/plan-resolver.ts:57-99`).

| Feature | BASIC | PRO | ENTERPRISE | DEMO | CUSTOM |
|---|---|---|---|---|---|
| `hasAfipBilling` | ❌ | ✅ | ✅ | ✅ | ✅ |
| `hasPublicCatalog` | ❌ | ✅ | ✅ | ✅ | ✅ |
| `hasClientLedger` | ❌ | ✅ | ✅ | ✅ | ✅ |
| `hasMultiCashbox` | ❌ | ✅ | ✅ | ✅ | ✅ |
| `hasSupplierFilter` | ❌ | ✅ | ✅ | ✅ | ✅ |
| `hasBudget` | ❌ | ✅ | ✅ | ✅ | ✅ |
| `hasNegativeStock` | ❌ | ✅ | ✅ | ✅ | ✅ |

> **Drift documental:** `docs/00-business-model.md` dice que PRO no incluye ARCA ni catálogo público y que ENTERPRISE los agrega. El seed real (`src/types/plan.ts`) da **todas** las features a PRO. Hay que decidir cuál es la regla comercial correcta antes de congelar el contrato de entitlements.

**Hallazgo:** `getEffectivePlan` pasa `overrides = null` siempre (`src/lib/plan-resolver.ts:96`), aunque el comentario menciona overrides de `BusinessFeatures`. No existe modelo `BusinessFeatures` en el schema actual. No hay overrides por negocio ni CRUD de planes.

### 4.4 Límites y cuotas

| Límite | BASIC | PRO | ENTERPRISE | DEMO |
|---|---|---|---|---|
| `maxUsers` | 1 | 5 | ∞ | 2 |
| `maxProducts` | 100 | 1.000 | ∞ | 10 |
| `maxCashboxes` | 1 | 3 | ∞ | 2 |
| `maxClients` | 50 | 500 | ∞ | 2 |
| `dailySalesLimit` | ∞ | ∞ | ∞ | 3 |
| `dailyProductsLimit` | ∞ | ∞ | ∞ | 5 |
| `dailyClientsLimit` | ∞ | ∞ | ∞ | 2 |

**Hallazgos:**
- `maxUsers` no se aplica porque no existe creación de usuarios.
- `maxCashboxes` se aplica indirectamente (`createCashbox` exige `hasMultiCashbox` si ya hay 1; `openSession` exige feature si ya hay otra sesión abierta), no con el límite numérico.
- `dailySalesLimit` se chequea antes y se incrementa después de la transacción (`sales/process.ts:85-87,326`), sin atomicidad → condición de carrera.
- `checkLimit` y `assertLimit` usan `>=`, correcto para “no superar”, pero el conteo se hace fuera de la transacción de creación.

### 4.5 Enforcement por acción (resumen)

| Dominio | Chequeo de sesión | `assertWritePermission` | Rol | Feature | Límite/cuota |
|---|---|---|---|---|---|
| Ventas | ✅ | ✅ | Sólo edición (permite todos) | AFIP si CAE | Ventas diarias |
| Devoluciones | ✅ | ✅ | ❌ | ❌ | ❌ |
| Nota de crédito | ✅ | ❌ (sólo rol) | ✅ | ❌ (prepare valida) | ❌ |
| Caja | ✅ | ✅ | ADMIN en CRUD | Multi-caja | ❌ |
| Stock | ✅ | ✅ | ❌ | ❌ | Productos |
| Clientes | ✅ | ✅ | ❌ | `hasClientLedger` en create | Clientes + cuota |
| Cuenta corriente | ✅ | ✅ (vía feature) | ❌ | `hasClientLedger` | ❌ |
| Pagos | ✅ | ✅ | ❌ | ❌ | ❌ |
| ARCA | ✅ | ❌ (rol + feature) | ADMIN/SUPER | `hasAfipBilling` | ❌ |
| Config negocio | ✅ | ✅ | ❌ | ❌ | ❌ |
| Superadmin | ✅ (salvo promote) | ❌ | SUPER | ❌ | ❌ |
| Público | ❌ | ❌ | ❌ | Catálogo | Rate limit |

---

## 5. Multi-tenancy

### 5.1 Regla

Cada `Business` es un tenant. Las tablas de dominio tienen `businessId`; las consultas deben filtrar por el `businessId` de la sesión, no por un valor del cliente.

### 5.2 Dónde se cumple

- La mayoría de los `findMany` usan `where: { businessId }` (`getProducts`, `getClients`, `getSalesAction`, `getCashboxes`, etc.).
- Devoluciones y notas de crédito validan tenant explícitamente y usan locks por orden (`sales/process.ts:358-372`, `sales/credit-note.ts:359-428`).
- Pagos validan tenant y bloquean la orden (`unpaid-orders.ts:598-604`).
- ARCA valida que un ADMIN no toque otro negocio (`arca.ts:14-38`).

### 5.3 Dónde se rompe o se debilita

| ID | Hallazgo | Evidencia |
|---|---|---|
| TEN-01 | `createPublicOrder` busca/crea cliente por `id = DNI` sin `businessId`. Un DNI existente en otro tenant se actualiza y se reutiliza. | `public-orders.ts:46-77` |
| TEN-02 | `createPublicOrder` acepta `businessId` del body y crea la orden con ese valor, sin validar que los productos pertenezcan al negocio. | `public-orders.ts:33-42,80-86` |
| TEN-03 | `createOrder` acepta `order.businessId` del caller; el lookup de productos y la actualización de cliente no filtran tenant. | `orders.ts:29-35,49-70,101-107` |
| TEN-04 | `processSaleAction` no valida que `products[].id` pertenezca al tenant; `bulkUpdateStock` actualiza por ID sin `businessId`. | `sales/process.ts:171-210`; `lib/batch-utils.ts:55-61` |
| TEN-05 | `updateProductsStock` y `updateMonthlyRankingAction` actualizan por ID sin tenant. | `billing.ts:63-80,91-128` |
| TEN-06 | `updateProduct`/`deleteProduct`/`updateStockAmount` buscan y actualizan por ID sin `businessId`. | `stock/products.ts:166-180,260-270,310-331` |
| TEN-07 | `updateOrderAction` permite que un `USER` edite ventas y borra/recrea `OrderItem`, que puede estar referenciado por devoluciones. | `sales/process.ts:537-538,804-817` |
| TEN-08 | `deleteOrderAction` no valida rol ni estado fiscal; puede borrar una venta pagada/facturada y su historial. | `sales/update.ts:125-153` |
| TEN-09 | `promoteToAdmin` no tiene ningún chequeo de autenticación. | `superadmin.ts:10-48` |
| TEN-10 | `updateBusinessBalance` acepta un monto arbitrario del cliente y no tiene feature/rol. | `billing.ts:13-58` |

> Los hallazgos TEN-01 a TEN-06 y TEN-09 son **P0**: permiten cruzar tenants, manipular stock/precios o escalar privilegios. Deben corregirse antes de exponer la API, o la API debe nacer con el filtro obligatorio y estos paths viejos deben quedar deshabilitados.

---

## 6. Inventario funcional por dominio

> Se agrupan los 119 exports por caso de uso. “Gate” indica el control principal; “Efectos” indica escrituras/eventos relevantes.

### 6.1 Ventas y facturación

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `processSaleAction` | Procesa una venta pagada: orden, items, stock, caja, movimientos, CAE. | Sesión + write + AFIP si CAE + cuota diaria | `$transaction`: busca sesión de caja OPEN; consume grant fiscal; crea `Order` + `OrderItem`; `bulkUpdateStock`; `StockMovement`; incrementa `CashBox`; crea `CashMovement`; `after`: ranking, Pusher, `revalidateTag`; incrementa uso diario. | Confía en totales/precios del cliente; no valida pertenencia de productos; no es idempotente. |
| `processReturnAction` | Devolución manual con devolución de dinero. | Sesión + write | Lock `FOR UPDATE` sobre `Order`; valida cantidades/reintegros; crea `SaleReturn` + items; incrementa stock; `StockMovement` RETURN; decrementa `CashBox`; `CashMovement` negativo. | Bien lockeada; exige caja abierta; no permite si hay NC pendiente/autorizada. |
| `updateOrderAction` | Edita una venta con historial de versiones. | Sesión + write + rol (permite todos) | Versionado vía `OrderUpdate.version` (sin lock explícito); diff de items/pagos/descuento/IVA; snapshot cada 10; revierte y reaplica stock; ajusta balance de cliente y caja. | Permite `USER`; borra/recrea items; puede romper FKs de devoluciones; no exige caja abierta. |
| `updateOrderCaeAction` | Adjunta CAE/datos fiscales a una venta existente. | Sesión + write | Valida orden y grant; bloquea si ya hay `fiscalSnapshot`; actualiza CAE, tipo, número, POS, IVA, documento; Pusher. | No valida rol ni estado de pago. |
| `deleteOrderAction` | Elimina una venta y restaura stock. | Sesión | Restaura stock item por item; borra `Order` (cascada); Pusher + revalidate. | Sin rol, sin chequeo fiscal, sin `StockMovement` de restauración. |
| `createBudgetAction` | Crea un presupuesto como orden `pendiente`/`inpago`. | Sesión + `hasBudget` | Crea `Order` + items; Pusher; revalidate. | No toca stock ni caja. |
| `getSalesAction` (2 implementaciones) | Lista ventas pagas con filtros y cursor. | Sesión; ADMIN/SUPER ven todo, USER sólo sus ventas por email | Sólo lectura. | Duplicado en `sales/history.ts` y `sales/get-sales.ts`. |
| `getSaleByIdAction` | Devuelve una venta completa. | Sesión + tenant | Sólo lectura; resuelve `billType` desde el último `OrderUpdate`. | Cualquier rol del tenant puede leer cualquier venta. |
| `getSaleHistoryAction` (2) | Historial de cambios de una venta. | Sesión + tenant | Sólo lectura. | Duplicado. |
| `getUniqueSellersAction` (2) | Lista vendedores. | Sesión; USER sólo su email | Sólo lectura. | Duplicado. |
| `getDailyReportAction` | Reporte diario de ventas, devoluciones y stock. | Sesión + tenant | 3 consultas en paralelo; agrega totales. | Usa timezone del servidor (`setHours`), no el del negocio. |
| `getVoucherNumberAction` | Pide el próximo número de comprobante a ARCA. | Rol | Servicio fiscal externo. | Depende de Cloud Function. |
| `saveOrderAction` | Crea una orden simple. | Sesión + write | Crea `Order` + items. | Legacy; solapa con `processSaleAction`. |
| `updateBusinessBalance` | Incrementa el total de una caja. | Sesión + write | Busca sesión activa o primera caja; incrementa total. | Monto arbitrario del cliente, sin auditoría. |
| `updateProductsStock` | Decrementa stock en lote. | Sesión + write | `$transaction` por item. | Sin tenant; N+1. |
| `updateMonthlyRankingAction` | Actualiza ranking mensual. | Sesión + write | `$transaction` de upserts. | Sin tenant; duplica lógica del `after()` de venta. |
| `getBusinessBalanceAction` | Suma `CashMovement.total`. | Sesión | Sólo lectura. | No usa `CashBox.total`. |

### 6.2 Devoluciones y notas de crédito

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `createCreditNoteAction` | Emite Nota de Crédito ARCA y finaliza localmente. | Sesión + rol (USER/ADMIN/SUPER) | Valida venta pagada, sin devolución manual, metadata fiscal, preflight ARCA, caja abierta; prepara voucher; lock de orden; reserva `SaleReturn` PENDING idempotente; emite AFIP fuera de tx; persiste CAE; finaliza en tx: claim AUTHORIZED, items, stock, caja, movimiento negativo. | Máquina de estados compleja y bien lockeada; requiere conciliación ante respuesta incierta. |
| `createOrRetryPaymentVoucherAction` | Emite/retry comprobante de pago. | Sesión + tenant | Servicio con reserva atómica, attempts, idempotencia; estado `PENDING/ISSUING/AUTHORIZED/FAILED/UNKNOWN`. | Bien diseñado; depende de AFIP. |
| `getPaymentVoucherStatusAction` | Consulta estado. | Sesión + tenant | Lectura. | — |
| `printPaymentVoucherAction` | Datos de impresión. | Sesión + tenant | Lectura. | — |
| `reconcilePaymentVoucherAction` | Reconcilia contra ARCA. | Sesión + tenant | Servicio de reconciliación. | — |

### 6.3 Caja

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `getCashboxes` | Lista cajas. | Sesión | Lectura. | — |
| `createCashbox` | Crea caja. | Write + ADMIN + multi-caja si ya hay 1 | Crea `CashBox`; revalidate. | No usa `maxCashboxes`. |
| `updateCashbox` | Renombra caja. | Write + ADMIN | Update por `{id,businessId}`. | — |
| `deleteCashbox` | Elimina caja si no tiene sesiones. | Write + ADMIN | Tx: cuenta sesiones; desasigna usuarios; delete. | Bloquea si hay historial. |
| `getActiveSession` | Sesión OPEN del usuario. | Sesión | Lectura. | — |
| `openSession` | Abre sesión de caja. | Write + multi-caja si ya hay otra OPEN | Verifica caja asignada (session o DB), no duplicado; crea `CashboxSession`. | Conteo/creación no atómicos. |
| `closeSession` | Cierra sesión y genera Z-Report. | Write | Lee órdenes/devoluciones de la sesión; calcula totales y diferencia; actualiza sesión CLOSED con `zReport`; setea `CashBox.total = expectedFinalBalance`. | Sobrescribe el total; no audita diferencias. |
| `getCashboxSessions` | Historial de sesiones. | Sesión | Lectura. | — |
| `createMovement` | Movimiento manual de caja. | Write | Crea `CashMovement`; Pusher; revalidate. | Sin idempotencia ni tipo/categoría. |
| `getMovements` | Lista movimientos. | Sesión | Lectura. | Sin paginación. |
| `getFilteredMovements` | Filtra por fecha/método con timezone del negocio. | Sesión | Lectura; suma con redondeo a peso y `BigInt`. | Bien resuelto el timezone; no pagina. |

### 6.4 Stock, productos y catálogo interno

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `createProduct` | Crea producto. | Write + límite de productos | Valida stock inicial ≥ 0; prefija código con proveedor; tx: crea producto + `StockMovement` PURCHASE si stock > 0; Pusher. | `salePrice` se calcula desde `price*gain`, ignora `salePrice` enviado. |
| `updateProduct` | Edita producto. | Write | Prefijo de proveedor; borra imágenes; tx: update + `StockMovement` ADJUSTMENT por delta; luego crea `ProductImage`. | Update por ID sin tenant; `imageUrls` fuera de tx. |
| `updateStockAmount` | Ajusta stock. | Write | Tx: lee producto, valida no negativo, update + ADJUSTMENT. | Sin tenant. |
| `deleteProduct` | Elimina producto. | Write | Tx: ADJUSTMENT negativo si stock > 0; delete; Pusher. | Sin tenant; el `StockMovement` se borra por cascada (comentario lo asume). |
| `getProducts`, `getProductsPaginated` | Lista/busca productos. | Sesión | Lectura tenant; paginación cursor; orden por ranking con SQL raw. | — |
| `getProductByCode`, `getProductsByCode` | Busca por código. | Sesión | Lectura tenant. | — |
| `getProductCurrentPrice(s)` | Precio actual. | Sesión | Lectura tenant. | — |
| `getProductsBySearch`, `getProductsFiltered`, `getFilteredProductIds` | Búsquedas/filtros. | Sesión | Lectura tenant. | — |
| `toggleProductCatalogAction` | Prende/apaga catálogo público. | Write | Update. | — |
| `getSuppliersForFilter` | Proveedores para filtro. | Sesión | Lectura. | — |
| `createBrand` / `createCategory` / `createSubcategory` | Crea clasificación. | Write | Crea; revalidate. | Sin límites. |
| `getBrands` / `getCategories` / `getSubcategories` | Lista clasificación. | Sesión | Lectura tenant. | — |
| `createSupplier` | Crea proveedor. | Write | Crea. | — |
| `getSuppliers` | Lista proveedores. | Sesión | Lectura. | — |
| `get/saveSupplierExcelColumnMapping` | Mapeo de columnas Excel. | Sesión | Lee/escribe JSON en `Supplier`. | — |
| `previewProductsBulk` | Preview de importación. | Sesión | Cálculos en memoria. | — |
| `createProductsBulk` | Crea productos en lote. | Write | Tx por lotes. | — |
| `bulkUpdatePrices` / `bulkUpdateAmounts` | Actualiza precios/stock en lote. | Write | Updates. | N+1 corregido parcialmente; sin tenant explícito. |
| `processBulkProductBatch` | Procesa lote de importación. | Write + `maxProducts` | Tx por lotes; clasifica CREATE/UPDATE/IGNORE. | Complejo; validar atomicidad. |
| `finalizeBulkImport` | Finaliza importación. | Write | Persiste cambios. | — |
| `getProductRankingsAction` | Ranking mensual. | Sesión | Lectura. | — |

### 6.5 Clientes, cuenta corriente y pagos

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `getClients`, `getClientsPage` | Lista/busca clientes. | Sesión | Lectura tenant; cursor; búsqueda por nombre/tel/email/CUIT. | — |
| `createClient` | Crea cliente. | Write + `hasClientLedger` + límite + cuota | Crea; incrementa uso diario; revalidate. | La feature se exige para **crear**, no para leer. |
| `updateClient` | Edita cliente. | Write | Valida pertenencia; sincroniza `cuit` ↔ documento fiscal; update. | — |
| `deleteClient` | Elimina cliente sin órdenes. | Write | Tx: valida; bloquea si tiene órdenes; delete. | — |
| `updateClientBalance` | Ajusta saldo. | Write | Incrementa/decrementa. | Sin feature, sin auditoría, sin motivo. |
| `createLedgerAccountAction` | Venta a cuenta corriente (consignación). | `hasClientLedger` | Tx: busca/crea cliente por nombre; crea orden `consignacion`/`inpago`; decrementa stock; `StockMovement`; ranking. | Solapa con `createUnpaidOrder`; cliente por nombre es frágil. |
| `getLedgerAccountsAction` | Lista cuentas (órdenes consignación). | Sesión | Lectura. | — |
| `addProductsToLedgerAction` | Agrega productos a una cuenta. | `hasClientLedger` | Tx: update total; crea items; stock; ranking. | No lockea la orden. |
| `createUnpaidOrder` | Venta impaga. | `hasClientLedger` | Valida cliente y stock; crea orden `confirmado`/`inpago`; stock; `StockMovement`; balance cliente; ranking en `after`. | Bien scoped; `businessId` del input se compara con sesión. |
| `registerPayment` | Registra pago (total/parcial). | Write | Idempotencia UUID; lock de orden; valida overpayment en pesos enteros; crea `CashMovement`; actualiza balance/cliente y `paidStatus`; posible voucher AFIP. | **Referencia de diseño** para idempotencia y locking. |
| `cancelUnpaidOrder` | Cancela orden impaga. | Write | Revierte stock y balance; borra movimientos/orden (con protección de voucher autorizado); ranking negativo en `after`. | Borra la orden; revisar auditoría y si corresponde soft delete. |
| `updateOrderDiscount` | Cambia descuento. | Write | Recalcula total/descuento. | — |
| `getUnpaidOrders`, `getClientUnpaidOrders`, `getClientUnpaidOrder` | Consultas. | `hasClientLedger` / sesión | Lectura tenant. | — |
| `addItemsToOrder`, `updateOrderItem`, `removeOrderItem` | Edita items de orden impaga. | Write + feature según operación | Tx: stock, total, balance, historial. | Validar locks y límites. |

### 6.6 Fiscal / ARCA

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `createAfipVoucherAction` | Emite factura ARCA. | Sesión + rol + `hasAfipBilling` (vía prepare) | Valida objeto plano, rechaza campos fiscales del cliente; proyecta input; prepara; emite; crea `AuthorizedFiscalSnapshotGrant` (token 64 hex, TTL 30 min). | Fuerte validación de entrada; depende de Cloud Function. |
| `updateBusinessArcaData` | Guarda datos ARCA. | ADMIN/SUPER + tenant + feature | Valida; encripta cert/key; update; revalidate. | `encrypt` con clave por defecto (ver SEC-01). |
| `getBusinessArcaData` | Lee datos ARCA. | ADMIN/SUPER + tenant + feature | Devuelve cert/key como `"CONFIGURADO"`. | Bien, no expone secretos. |
| `generateCertsAction` | Genera certificado/clave. | ADMIN/SUPER + tenant + feature | Genera, encripta, guarda. | — |
| `createCreditNoteAction` | Ver 6.2. | — | — | — |
| `getVoucherNumberAction` | Ver 6.1. | — | — | — |

### 6.7 Negocio, configuración, planes y superadmin

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `getBusinessBySlug` | Datos públicos del negocio. | Público | Lectura. | Logging de slug. |
| `getBusinessStatusAction` | Estado de cuenta + mensaje/block. | Sesión | Lectura; calcula mora por día de mes. | `DESACTIVADO` devuelve `shouldBlock`, pero los gates no lo aplican. |
| `updateBusinessStatusAction` | Cambia estado (ACTIVO/MOROSO/DESACTIVADO). | SUPER_ADMIN | Update; revalidate. | — |
| `registerPaymentAction` | Registra pago SaaS. | SUPER_ADMIN | Update `lastPaymentDate`, `accountStatus = ACTIVO`. | No hay invoice/subscription. |
| `getBusinessBillingInfoAction` | Datos fiscales del negocio. | Sesión | Lectura. | — |
| `getBusinessConfig` | Configuración/branding. | Sesión | Lectura. | — |
| `updateBusinessConfig` | Edita branding/notificaciones/timezone. | Write | Update; revalidate. | Sin rol ADMIN. |
| `get/updateBusinessPrintSettingsAction` | Config de impresión. | Sesión / ADMIN | Lectura/update. | — |
| `getTrialInfo` | Trial DEMO y cuotas. | Sesión | Lectura de plan + business. | — |
| `promoteToAdmin` | Crea negocio y promueve usuario. | **Ninguno** | Tx: valida slug; crea `Business`; actualiza `User.role/businessId`. | **P0**: cualquiera puede invocarla. |
| `getAllBusinesses` | Lista negocios + counts. | SUPER_ADMIN | Lectura. | — |
| `deleteBusiness` | Elimina negocio. | SUPER_ADMIN | Delete (cascadas). | Sin confirmación/soft delete; peligroso. |
| `updateBusinessPlanAction` | Asigna plan a negocio. | SUPER_ADMIN | Valida plan; update. | No hay CRUD de planes. |

### 6.8 Catálogo público y pedidos

| Acción / grupo | Qué hace | Gate | Transacción y efectos | Observaciones |
|---|---|---|---|---|
| `getPublicProductsByBusinessId` | Catálogo público. | Rate limit + `hasPublicCatalog` | Lectura productos `catalog=true`, `salePrice>0`. | Devuelve stock (`amount`) y detalles. |
| `getPublicProductById` | Detalle público. | Rate limit | Lectura por `{id,businessId,catalog,salePrice>0}`. | **No** chequea `hasPublicCatalog`. |
| `createPublicOrder` | Pedido público. | Rate limit global | Tx: busca/crea cliente por DNI; crea orden `pendiente`/`inpago`; Pusher. | **P0**: tenant/precios/productos no validados; rate limit global. |

### 6.9 Atajos, impresión y reportes

| Acción / grupo | Qué hace | Gate | Observaciones |
|---|---|---|---|
| `getShortcutConfigsAction` | Lee atajos por negocio. | Sesión + businessId igual a sesión | Valida tenant. |
| `saveShortcutConfigAction` | Guarda atajo. | Sesión + tenant | Valida producto del tenant. |
| `deleteShortcutConfigAction` | Borra atajo. | Sesión + tenant | — |
| `getProductByShortcutAction` | Producto por atajo. | Sesión + tenant | — |
| `getProductRankingsAction` | Ranking. | Sesión | — |
| `getDailyReportAction` | Reporte diario. | Sesión | Ver 6.1. |
| `getBusinessBalanceAction` | Balance de caja. | Sesión | Ver 6.1. |

### 6.10 API Routes existentes

| Ruta | Método | Comportamiento | Problema |
|---|---|---|---|
| `/api/auth/[...nextauth]` | * | Handler de NextAuth. | — |
| `/api/clients` | GET | Lista clientes del tenant. | Duplica `getClients`. |
| `/api/unpaid-orders` | GET/POST | Lista/crea órdenes impagas. | Duplica actions; no usa el contrato de errores; el POST confía en body. |

---

## 7. Convenciones y contratos actuales

### 7.1 Resultado

```ts
type ActionResult<T> =
  | { success: true; data: T; message?: string }
  | { success: false; error: string; code?: ErrorCode };

type ErrorCode =
  | "UNAUTHENTICATED" | "DELINQUENT" | "FORBIDDEN" | "LIMIT_EXCEEDED"
  | "NOT_FOUND" | "VALIDATION_ERROR" | "INTERNAL_ERROR";
```

**Problema:** no todas las actions lo usan. Hay retornos `{ error }`, `{ success: string }`, arrays crudos, `null`, `0`, `{ success: false, error }` sin `code`, etc. La UI compensa con chequeos ad-hoc.

### 7.2 Validación

- Zod en `sales/process.ts`, `clients.ts`, `unpaid-orders.ts`, `payment-voucher.ts`, `credit-note.ts`, `schemas/index.ts`.
- Validación manual en `orders.ts`, `billing.ts`, `stock/bulk.ts`, etc.
- `unknown` + parsing defensivo en AFIP.
- No hay un schema compartido entre action, API route y UI.

### 7.3 Idempotencia

| Operación | Idempotencia | Evidencia |
|---|---|---|
| Pago de orden impaga | ✅ UUID + hash de request + unique `(businessId, idempotencyKey)` | `unpaid-orders.ts:500-568`; `schema.prisma:564` |
| Nota de crédito | ✅ `idempotencyKey` + unique `(businessId, idempotencyKey)` | `credit-note.ts:33,408-427`; `schema.prisma:528` |
| Payment voucher | ✅ reserva atómica + attempts | `lib/server/payment-voucher.ts` |
| Venta | ❌ | `sales/process.ts` |
| Devolución | ❌ | `sales/process.ts:344` |
| Movimiento de caja | ❌ | `movements.ts:153` |

### 7.4 Concurrencia y locks

- `SELECT ... FOR UPDATE` sobre `Order` en devoluciones, nota de crédito y pagos.
- `OrderUpdate.version` para historial, sin lock explícito (puede duplicar versión en concurrencia).
- `openSession` y `closeSession` sin lock.
- `processSaleAction` sin lock de stock; `bulkUpdateStock` hace `amount = amount + change`, atómico a nivel fila, pero no valida stock negativo en la misma query.
- `updateProduct` valida stock con lectura previa y luego update; race condition.

### 7.5 Dinero

- `Float` en Prisma/PostgreSQL (`Product.price`, `Order.total`, `CashMovement.total`, etc.).
- `Decimal(12,2)` sólo en `PaymentVoucher.amount` y `observedTotal`.
- Pagos con redondeo a pesos enteros (`toPositiveWholePesos`, `MAX_WHOLE_PESO_AMOUNT`).
- Descuentos con `Math.round` en algunos paths y sin redondeo en otros.
- **Riesgo:** errores de punto flotante y diferencias de centavos en conciliaciones.

### 7.6 Fechas y timezone

- `Business.timezone` default `America/Argentina/Buenos_Aires`.
- `getFilteredMovements` resuelve límites de día con `Intl` y offsets (bien).
- Reportes usan `setHours(0,0,0,0)` del servidor (no del negocio).
- `DailyUsage.date` se normaliza a UTC midnight.

### 7.7 Cache y revalidación

- `revalidateTag` con tags en `src/lib/cache-tags.ts` (`STOCK`, `CASHBOX`, `ORDERS`, `SALES`, `CLIENTS`, `BUSINESS`, `SUPERADMIN`, `ARCA`, `MOVEMENTS`).
- `revalidatePath` en algunos paths (`/clients`, `/admin/settings`, `/sales/{id}`).
- No hay cache de API; la API deberá definir su propia estrategia.

### 7.8 Realtime

- `pusherServer.trigger` en ventas, devoluciones, pedidos públicos, pagos, movimientos y CRUD de productos.
- Canales: `orders-{businessId}`, `movements-{businessId}`.
- Cliente: `pusherClient` sin auth; canales públicos.

### 7.9 Auditoría

- `OrderUpdate` guarda historial de ventas con `changes`, `snapshot`, `updatedById`, `version`.
- No hay auditoría general de login, cambios de rol, configuración, ARCA, precios, caja o superadmin.
- `StockMovement` y `CashMovement` son trazabilidad operativa, no auditoría de acciones.

### 7.10 Encriptación

- `src/lib/encryption.ts`: AES-256-CBC, IV aleatorio, clave desde `ARCA_ENCRYPTION_KEY` con **default hardcodeado** `"12345678901234567890123456789012"`.
- Sin autenticación de mensaje (CBC no es AEAD).
- Sin key ID/rotación.

### 7.11 Rate limiting

- `src/lib/rate-limiter.ts`: Map en memoria, ventana deslizante, limpieza cada 60 s.
- Límites: catálogo 60/min, pedidos públicos 20/min, búsqueda catálogo 30/min.
- `createPublicOrder` usa una clave **global** `"public-order-global"` para todos los negocios/IPs (`public-orders.ts:34`).
- No funciona con múltiples instancias.

---

## 8. Modelo de datos e invariantes

### 8.1 Entidades principales

| Entidad | Rol | Tenant | Relaciones clave |
|---|---|---|---|
| `Business` | Tenant + config + plan | — | users, products, clients, orders, cashboxes, sessions, ARCA |
| `User` | Actor | `businessId` | business, cashbox, sessions, orderUpdates |
| `Account` | OAuth | vía user | provider |
| `PlanDefinition` | Plan/features/limits | global | businesses |
| `Product` | Ítem vendible | `businessId` | supplier, brand, category, subcategory, images, ranking, movements |
| `ProductImage` | Imágenes | vía product | — |
| `ProductRanking` | Analytics mensual | `businessId` | product |
| `Category` / `Subcategory` / `Brand` | Clasificación | `businessId` | products |
| `Supplier` | Proveedor | `businessId` | products |
| `Client` | Cliente | `businessId` | orders |
| `Order` | Venta/pedido/presupuesto | `businessId` | client, items, returns, updates, movements, cashboxSession |
| `OrderItem` | Línea | vía order | product, returns |
| `OrderUpdate` | Historial de venta | `businessId` | order, user |
| `StockMovement` | Movimiento de stock | `businessId` | product, order |
| `SaleReturn` / `SaleReturnItem` | Devolución/NC | `businessId` | order, items |
| `CashBox` | Caja | `businessId` | users, sessions |
| `CashboxSession` | Turno de caja | `businessId` | user, cashbox, orders, movements |
| `CashMovement` | Movimiento de caja | `businessId` | order, session, paymentVoucher |
| `PaymentVoucher` / `PaymentVoucherAttempt` | Comprobante de pago | `businessId` | cashMovement |
| `AuthorizedFiscalSnapshotGrant` | Grant fiscal de un solo uso | `businessId` | — |
| `DailyUsage` | Cuota diaria | `businessId` | — |
| `ShortcutConfig` | Atajos | `businessId` | product |
| `VerificationToken` | Token de verificación | global | — |

### 8.2 Invariantes de negocio

1. Una venta pagada debe tener una `CashboxSession` OPEN del usuario.
2. El stock se descuenta en la misma transacción que la venta; no puede quedar negativo salvo `hasNegativeStock`.
3. Los movimientos de caja se crean sólo para pagos en efectivo (o devoluciones/NC).
4. `CashBox.total` es un acumulado de efectivo, no el saldo contable.
5. Una orden facturada (`CAE`/`fiscalSnapshot`) no se puede editar ni borrar sin NC.
6. Una orden no puede tener simultáneamente devolución manual y NC.
7. Una NC requiere venta pagada, datos fiscales inequívocos, caja abierta y grant fiscal.
8. Un pago no puede exceder el saldo restante y es idempotente por `(businessId, idempotencyKey)`.
9. El cliente sólo puede operar dentro de su `businessId`.
10. Los límites/cuotas del plan se aplican server-side.

### 8.3 Constraints faltantes o débiles

- No hay unique de `Product.code` por `businessId` (sólo índices).
- No hay unique de factura por `(businessId, pointOfSale, voucherType, invoiceNumber)`.
- No hay check constraints de montos ≥ 0, stock ≥ 0, descuentos 0–100.
- `Order.total` no se deriva de `OrderItem` a nivel DB.
- `Client.balance` no tiene historial contable (sólo el campo).
- `CashBox.total` no tiene historial de ajustes.
- `SaleReturn` tiene un índice parcial de PostgreSQL para NC que **no está declarado en Prisma** (`schema.prisma:526-528`); Alembic debe replicarlo.
- No hay soft delete ni retención.
- `VerificationToken` no se usa en un flujo de verificación.

---

## 9. Dependencias externas

| Dependencia | Uso | Riesgo |
|---|---|---|
| PostgreSQL | Persistencia | Único punto de fallo; backups no documentados. |
| NextAuth | Sesión | JWE propio; no verificable por FastAPI sin puente. |
| Pusher | Realtime | Canales públicos; dependencia SaaS. |
| Firebase Storage | Imágenes | Subida directa desde cliente; sin validación server-side. |
| Cloud Function ARCA | Emisión fiscal | Dependencia externa; timeouts; sin circuit breaker visible. |
| QZ Tray / impresión | Impresión local | Client-side; no aplica a la API. |
| `xlsx`, `jspdf`, `html2canvas` | Import/export/PDF | Client-side; la API necesitará equivalentes server-side para exports. |

---

## 10. Deuda y duplicaciones

| ID | Deuda | Evidencia |
|---|---|---|
| DEBT-01 | `getSalesAction` duplicado. | `sales/history.ts:386`, `sales/get-sales.ts:47` |
| DEBT-02 | `getSaleHistoryAction` duplicado. | `sales/history.ts:498`, `sales/get-sale-history.ts:9` |
| DEBT-03 | `getUniqueSellersAction` duplicado. | `sales/history.ts:470`, `sales/unique-sellers.ts:6` |
| DEBT-04 | `saveOrderAction` vs `processSaleAction`. | `billing.ts:158`, `sales/process.ts:67` |
| DEBT-05 | `createLedgerAccountAction` vs `createUnpaidOrder`. | `ledger/index.ts:45`, `unpaid-orders.ts:350` |
| DEBT-06 | `createOrder` vs `createUnpaidOrder` vs `processSaleAction`. | `orders.ts:37`, `unpaid-orders.ts:350`, `sales/process.ts:67` |
| DEBT-07 | `updateBusinessBalance` / `updateProductsStock` / `updateMonthlyRankingAction` son primitivas legacy. | `billing.ts:13,63,91` |
| DEBT-08 | API Routes duplican actions. | `src/app/api/clients/route.ts`, `src/app/api/unpaid-orders/route.ts` |
| DEBT-09 | `BusinessUserSchema` y `RegisterSchema` sin uso. | `src/schemas/index.ts` |
| DEBT-10 | Documentación desactualizada (Next 15 vs 16; `BusinessFeatures` inexistente; PRO features). | `docs/00-business-model.md`, `docs/01-architecture.md`, `src/types/plan.ts` |

---

## 11. Hallazgos críticos

> **P0** = explotable o con impacto financiero/tenant directo. **P1** = riesgo alto o deuda que bloquea la migración. **P2** = mejora necesaria pero no bloqueante.

### 11.1 P0 — Corregir antes de exponer la API

| ID | Hallazgo | Evidencia | Impacto | Acción propuesta |
|---|---|---|---|---|
| SEC-01 | `promoteToAdmin` no valida sesión ni rol. | `superadmin.ts:10-48` | Cualquier cliente puede crear un negocio y promover un usuario a ADMIN. | Eliminar/disable hasta implementar endpoint `POST /admin/users/{id}/promote` con `SUPER_ADMIN` + auditoría. |
| TEN-01 | Pedido público busca/crea cliente por DNI sin tenant. | `public-orders.ts:46-77` | Modifica PII de un cliente de otro negocio; colisión de PK global. | `Client` debe tener unique `(businessId, fiscalDocumentNumber)` o lookup por tenant; nunca usar DNI como PK. |
| TEN-02 | Pedido público acepta `businessId`, precios y total del body. | `public-orders.ts:8-31,80-86` | Pedido fraudulento, precio manipulado, orden en otro tenant. | Tenant desde slug/token de negocio; precios y stock recalculados server-side; validar productos del tenant. |
| FIN-01 | Venta confía en precios/subtotales/total del cliente. | `sales/process.ts:96-97,171-181` | Subfacturación, descuadre de caja/stock, evasión. | `POST /sales/quote` server-side; la venta recibe `quote_id` o items sin precio y recalcula. |
| TEN-03 | Venta actualiza stock por ID sin tenant. | `sales/process.ts:207-210`; `lib/batch-utils.ts:55-61` | Modificar stock de otro tenant si se conoce un ID. | `bulkUpdateStock` con `businessId` en el `WHERE`; validar pertenencia antes. |
| TEN-04 | `createOrder` usa `businessId` del input y lookups sin tenant. | `orders.ts:29-35,49-70,101-107` | Escritura cruzada de tenant. | Derivar tenant de la sesión; eliminar `businessId` del DTO; filtros obligatorios. |
| TEN-05 | `updateProductsStock`/`updateMonthlyRankingAction` por ID sin tenant. | `billing.ts:63-80,91-128` | Manipulación de stock/ranking de otro tenant. | Retirar o reescribir con tenant. |
| SEC-02 | Encriptación con clave default y AES-CBC. | `lib/encryption.ts:4-12` | Certificados/claves ARCA comprometidos si no se setea env; sin integridad. | AES-256-GCM/Fernet, clave obligatoria desde secret manager, key ID, rotación, migración. |

### 11.2 P1 — Riesgo alto / bloqueante de diseño

| ID | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| AUT-01 | `assertWritePermission` no bloquea `DESACTIVADO`. | `auth-gates.ts:20` | Negocio desactivado sigue operando. |
| AUT-02 | `updateOrderAction` permite `USER` y borra/recrea items. | `sales/process.ts:537-538,804-817` | Edición no autorizada; FKs de devoluciones rotas. |
| AUT-03 | `deleteOrderAction` sin rol ni chequeo fiscal. | `sales/update.ts:125-153` | Borrado de ventas facturadas/pagadas; pérdida de auditoría. |
| AUT-04 | `updateBusinessConfig` sin rol ADMIN. | `business-config.ts:37-65` | Cualquier usuario cambia branding/timezone. |
| AUT-05 | `updateClientBalance` sin feature/auditoría. | `clients.ts:253-267` | Ajustes arbitrarios de deuda. |
| OPS-01 | Rate limiter en memoria y clave global para pedidos públicos. | `lib/rate-limiter.ts:11`; `public-orders.ts:34` | Bypass con múltiples instancias; bloqueo global. |
| OPS-02 | Canales Pusher públicos. | `lib/pusher-client.ts:3-8`; `PeriodicReport.tsx:97` | Fuga de eventos por `businessId`. |
| OPS-03 | Sin idempotencia en ventas/devoluciones/movimientos. | `sales/process.ts`, `movements.ts` | Doble submit crea duplicados. |
| OPS-04 | Cuota diaria check-then-act. | `sales/process.ts:85-87,326` | Se supera el límite con concurrencia. |
| DATA-01 | Dinero en `Float`. | `schema.prisma` | Errores de centavos; conciliación fiscal. |
| DATA-02 | Sin constraints de montos/stock/factura. | `schema.prisma` | Datos inválidos persistentes. |
| SEC-03 | `allowDangerousEmailAccountLinking` + email no verificado. | `auth.config.ts:16`; `auth.ts:51-56` | Account takeover por email. |
| SEC-04 | Middleware `/catalogo` por substring. | `proxy.ts:11,21-23` | Bypass de auth. |
| SEC-05 | `getPublicProductById` no chequea plan. | `catalog.ts:79-131` | Catálogo público fuera de plan. |
| SEC-06 | Sin rate limit/lockout/MFA en login. | `auth.ts` | Fuerza bruta. |

### 11.3 P2 — Deuda y calidad

| ID | Hallazgo | Evidencia |
|---|---|---|
| QUAL-01 | Contratos de retorno heterogéneos. | múltiples actions |
| QUAL-02 | Sin paginación en listas grandes (`getMovements`, `getClients`, etc.). | `movements.ts:190`; `clients.ts:69` |
| QUAL-03 | `console.log`/`console.error` como observabilidad. | múltiples |
| QUAL-04 | Sin request ID/tracing. | global |
| QUAL-05 | Sin OpenAPI/versionado. | global |
| QUAL-06 | Reportes con timezone del servidor. | `sales/history.ts:263-266` |
| QUAL-07 | `closeSession` sobrescribe `CashBox.total`. | `cashbox.ts:286-291` |
| QUAL-08 | Duplicaciones de actions. | §10 |
| QUAL-09 | Documentación drift. | §10, §4.3 |

---

## 12. Implicancias para la API FastAPI

### 12.1 Lo que la API debe garantizar

1. **Tenant derivado del token**, no del body/path (salvo endpoints de superadmin explícitos).
2. **Precios y totales calculados server-side**; el cliente envía productos/cantidades, no importes confiables.
3. **Idempotencia** en todas las escrituras financieras.
4. **Locks y transacciones** equivalentes o mejores que las actuales.
5. **Contrato de errores estable** (`code` machine-readable + mensaje humano).
6. **Auditoría** de operaciones sensibles (auth, admin, fiscal, dinero, usuarios).
7. **Paginación cursor** y filtros whitelisteados.
8. **Dinero en Decimal** en el dominio.
9. **Eventos outbox** para realtime/notificaciones, no side effects dentro de la transacción.
10. **OpenAPI** como fuente de verdad y tests de contrato.

### 12.2 Mapa de módulos target

| Módulo target | Responsabilidad | Actions actuales que absorbe |
|---|---|---|
| `identity` | Auth, usuarios, roles, sesiones, invitaciones | NextAuth + gap de ABM |
| `tenancy` | Business, config, plan/entitlements, estado | `business.ts`, `business-config.ts`, `plan.ts`, `superadmin.ts` (parte) |
| `catalog` | Productos, categorías, marcas, proveedores, imágenes | `stock/*`, `brands.ts`, `categories.ts`, `subcategories.ts` |
| `inventory` | Stock, movimientos, ajustes, importación | `stock/*`, `billing.updateProductsStock` |
| `sales` | Órdenes, items, historial, devoluciones, presupuestos | `sales/*`, `orders.ts`, `budget.ts`, `billing.ts` |
| `cash` | Cajas, sesiones, movimientos, Z-report | `cashbox.ts`, `movements.ts`, `billing.updateBusinessBalance` |
| `clients` | Clientes, balance, cuenta corriente, pagos | `clients.ts`, `ledger/*`, `unpaid-orders.ts` |
| `fiscal` | ARCA, certificados, vouchers, NC, payment vouchers | `afip.ts`, `arca.ts`, `generate-certs.ts`, `voucher.ts`, `sales/credit-note.ts`, `payment-voucher.ts` |
| `public` | Catálogo público, pedidos públicos | `catalog.ts`, `public-orders.ts` |
| `reporting` | Reportes, rankings, exports | `sales/history.ts` (reportes), `stock/ranking.ts` |
| `admin` | Superadmin, planes, auditoría | `superadmin.ts`, `business.ts` (superadmin) |
| `notifications` | Email, push, realtime events | Pusher + `lib/mail.ts` |
| `files` | Uploads, imágenes, PDFs | Firebase Storage + print libs |

### 12.3 Reglas de dependencia

- `sales` puede llamar a `catalog`/`inventory`/`cash`/`clients` por interfaces de servicio, no por tablas.
- `fiscal` es invocado por `sales`/`clients`; no al revés.
- `public` usa casos de uso de `catalog`/`sales`, con políticas propias (sin auth, rate limit).
- `reporting` lee modelos de otros módulos; idealmente vía read models/vistas, no writes.
- `admin` orquesta tenancy/identity; no implementa lógica de ventas.
- El kernel compartido sólo contiene: config, DB session, auth context, errores, paginación, dinero, tiempo, IDs, idempotencia, outbox, logging, métricas.

---

## 13. Anexo — Trazabilidad resumida

| Dominio AS-IS | Archivos | Exports | Módulo target | Fase sugerida |
|---|---|---:|---|---|
| Ventas | `sales/process.ts`, `sales/update.ts`, `sales/history.ts`, `sales/get-sales.ts`, `sales/get-sale-history.ts`, `sales/unique-sellers.ts`, `sales/report.ts`, `orders.ts`, `billing.ts`, `budget.ts`, `voucher.ts` | ~30 | `sales` | F3 |
| Devoluciones/NC | `sales/process.ts`, `sales/credit-note.ts` | ~3 | `sales` + `fiscal` | F3/F6 |
| Caja | `cashbox.ts`, `movements.ts` | ~11 | `cash` | F4 |
| Stock | `stock/*`, `brands.ts`, `categories.ts`, `subcategories.ts` | ~30 | `catalog` + `inventory` | F2 |
| Clientes/Cuenta | `clients.ts`, `ledger/index.ts`, `unpaid-orders.ts` | ~20 | `clients` | F5 |
| Fiscal | `afip.ts`, `arca.ts`, `generate-certs.ts`, `payment-voucher.ts` | ~10 | `fiscal` | F6 |
| Negocio/Planes | `business.ts`, `business-config.ts`, `business-print-settings.ts`, `plan.ts`, `superadmin.ts` | ~15 | `tenancy` + `admin` | F1/F9 |
| Público | `catalog.ts`, `public-orders.ts` | ~3 | `public` | F7 |
| Reportes | `sales/history.ts`, `stock/ranking.ts` | ~3 | `reporting` | F8 |
| Atajos | `shortcuts.ts` | ~4 | `tenancy`/`catalog` | F2/F9 |
| Auth/Usuarios | `auth.ts`, `auth.config.ts`, `proxy.ts` | — | `identity` | F1/F9 |

> Los conteos son aproximados por agrupación; el total exacto de exports es 119. La fase sugerida se detalla en `03-roadmap-migracion.md`.
