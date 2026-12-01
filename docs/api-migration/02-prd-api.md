# 02 — PRD: API POS en FastAPI (monolito modular)

> **Versión:** 0.1 (borrador para revisión)  
> **Fecha:** 2026-11-30  
> **Estado:** propuesto  
> **Depende de:** [01-arquitectura-funcional.md](./01-arquitectura-funcional.md)  
> **Documentos relacionados:** [03-roadmap-migracion.md](./03-roadmap-migracion.md), [04-brechas-y-propuestas.md](./04-brechas-y-propuestas.md), [05-contratos-api.md](./05-contratos-api.md)

---

## 1. Contexto y problema

El POS funciona hoy con Next.js + Server Actions + Prisma. Es un monolito de despliegue único donde la lógica de negocio, la autenticación, la autorización, la persistencia y los efectos secundarios (cache, Pusher, ARCA) están acoplados en 119 exports distribuidos en 39 archivos.

Ese diseño tiene tres límites:

1. **No hay una frontera de API estable.** La UI llama funciones internas; cualquier cliente distinto de Next (mobile, integraciones, partners) no tiene contrato.
2. **La seguridad depende de que cada action repita los mismos chequeos.** El relevamiento muestra omisiones de tenant, de rol y de validación de importes.
3. **El despliegue y la escalabilidad están atados al frontend.** No se puede escalar la lógica de negocio, correr jobs pesados o exponer integraciones sin arrastrar el runtime de Next.

La migración propone una **API HTTP en FastAPI** con arquitectura de **monolito modular**, ejecutada en Docker junto a PostgreSQL, que gradualmente reemplaza las Server Actions manteniendo la compatibilidad con la UI actual.

---

## 2. Objetivos y métricas de éxito

### 2.1 Objetivos

| ID | Objetivo |
|---|---|
| O-01 | Exponer un contrato HTTP versionado (`/api/v1`) que cubra los casos de uso actuales y los nuevos (usuarios, features, auditoría). |
| O-02 | Centralizar autenticación, autorización, tenancy y validación en una capa única y testeable. |
| O-03 | Garantizar integridad financiera: precios/totales server-side, idempotencia, locks y auditoría. |
| O-04 | Permitir migración incremental sin big bang, con rollback por módulo. |
| O-05 | Ejecutar API y PostgreSQL en contenedores separados, con configuración segura y reproducible. |
| O-06 | Dejar una base extensible para mobile, integraciones, webhooks y reportes. |

### 2.2 Métricas

| Métrica | Target |
|---|---|
| Cobertura de casos de uso actuales | 100% mapeados; 0 acciones huérfanas al final de F10 |
| Defectos P0 de tenant/financieros en tests de contrato | 0 |
| p95 de endpoints CRUD | < 300 ms (sin dependencias externas) |
| p95 de venta sin AFIP | < 800 ms |
| p95 de emisión AFIP | < 5 s o respuesta asíncrona con estado |
| Disponibilidad mensual | ≥ 99.9% |
| Errores 5xx | < 1% de requests |
| Cobertura de tests de invariantes críticos | 100% de venta, devolución, pago, NC, caja |
| Rollback de un módulo | < 15 min (flag off) |
| Secretos en repositorio/imagen | 0 |
| Drift de conciliación caja/stock en shadow mode | 0 diferencias no explicadas |

---

## 3. Alcance

### 3.1 In scope

- API REST/JSON en FastAPI para los dominios: identidad, tenancy, catálogo, inventario, ventas, caja, clientes/cuenta corriente, fiscal, público, reportes, administración.
- Autenticación y autorización con tenancy y permisos.
- Migración strangler de Server Actions a fachada Next → API.
- Docker: `api`, `db` (PostgreSQL) y job de migraciones por defecto; `worker` y `redis` opcionales en el perfil `scale`.
- OpenAPI 3.1, tests de contrato, integración y seguridad.
- Observabilidad: logs estructurados, métricas, trazas, health checks.
- Auditoría de operaciones sensibles.
- Endurecimiento de los P0 del AS-IS antes de exponer escrituras.

### 3.2 Out of scope (v1)

- Reescritura de la UI o migración a otro framework frontend.
- Microservicios, Kubernetes obligatorio, multi-región.
- Reemplazo inmediato de Pusher (se abstrae detrás de un puerto de eventos).
- Reemplazo inmediato de Firebase Storage (se abstrae detrás de un puerto de archivos).
- Cambio de las reglas fiscales de ARCA/AFIP.
- App mobile nativa.
- Facturación electrónica de otros países.
- Event sourcing completo; se usa auditoría + outbox + historial de ventas.
- Eliminación de Prisma en F1–F9; se elimina en F10 cuando no queden tablas sin migrar.

---

## 4. Usuarios y roles

| Persona | Necesidad | Permisos esperados |
|---|---|---|
| Superadmin | Gestionar negocios, planes, estados, auditoría | Global; acciones explícitas y auditadas |
| Admin de negocio | Configurar su negocio, usuarios, cajas, ARCA, ver reportes | Todo su tenant, salvo acciones reservadas a superadmin |
| Vendedor/operador | Vender, abrir/cerrar caja, consultar sus ventas | Operación diaria; sin configuración ni usuarios |
| Cliente público | Ver catálogo y hacer pedido | Sin login; rate limit y anti-abuso |
| Integración/partner (futuro) | Consumir API con API key/OAuth | Scopes acotados por tenant |

### 4.1 Modelo de autorización

- **Roles base** para compatibilidad: `SUPER_ADMIN`, `ADMIN`, `USER`.
- **Permisos** granulares (`sales:create`, `sales:update`, `cash:open`, `cash:close`, `catalog:write`, `users:manage`, `fiscal:issue`, `reports:read_all`, `admin:businesses`).
- Los roles son presets de permisos; un negocio puede tener overrides (futuro).
- `SUPER_ADMIN` no es un permiso implícito en endpoints de tenant: para actuar sobre un negocio debe usar endpoints `/admin/*` con `X-Business-Id` explícito y auditoría.
- Las features de plan se evalúan **server-side**; el token puede llevar `plan_version` como hint, pero las escrituras sensibles revalidan contra DB/cache.

---

## 5. Módulos y límites

| Módulo | Responsabilidad | Datos propios |
|---|---|---|
| `identity` | Login, tokens, usuarios, roles, permisos, invitaciones, sesiones, MFA | `User`, `Account`, `Session`, `RefreshToken`, `Invitation`, `Role`, `Permission`, `RolePermission`, `UserRole` |
| `tenancy` | Business, configuración, plan/entitlements, estado | `Business`, `PlanDefinition`, `BusinessFeatureOverride`, `Subscription`, `SubscriptionInvoice` |
| `catalog` | Productos, imágenes, categorías, marcas, proveedores | `Product`, `ProductImage`, `Category`, `Subcategory`, `Brand`, `Supplier` |
| `inventory` | Stock, movimientos, ajustes, importación | `StockMovement` |
| `sales` | Órdenes, items, historial, devoluciones, presupuestos | `Order`, `OrderItem`, `OrderUpdate`, `SaleReturn`, `SaleReturnItem` |
| `cash` | Cajas, sesiones, movimientos, Z-report, arqueos | `CashBox`, `CashboxSession`, `CashMovement`, `CashCount` |
| `clients` | Clientes, balance, cuenta corriente, pagos | `Client`, `LedgerEntry` (nuevo) |
| `fiscal` | ARCA, certificados, vouchers, NC, payment vouchers | `PaymentVoucher`, `PaymentVoucherAttempt`, `AuthorizedFiscalSnapshotGrant` |
| `public` | Catálogo y pedidos públicos | Sin tablas propias; usa `catalog`/`sales` |
| `reporting` | Reportes, rankings, exports | Read models/vistas |
| `admin` | Superadmin, planes, auditoría | `AuditEvent` (compartido) |
| `notifications` | Email, push, realtime | `Notification`, `NotificationPreference`, `OutboxEvent` |
| `files` | Uploads, imágenes, PDFs | `FileObject` |

### 5.1 Reglas de dependencia

```text
sales ──> catalog, inventory, cash, clients, fiscal (interfaces)
clients ──> sales? No. clients expone casos de uso; sales consulta clientes.
fiscal ──> sales (sólo lectura de orden), tenancy (config)
public ──> catalog, sales
reporting ──> lectura de todos; nunca escribe
admin ──> identity, tenancy
notifications ──> eventos de todos
files ──> identity/tenancy (ownership)
```

- Prohibido importar modelos SQLAlchemy de otro módulo.
- Prohibido hacer JOIN directo entre tablas de módulos distintos sin una vista/read model acordada.
- Validar con `import-linter` en CI.

---

## 6. Requisitos funcionales

> Formato: **ID — requisito.** Criterio de aceptación resumido. La fase de implementación está en el roadmap.

### 6.1 Identidad y usuarios

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-IAM-01 | Login con email/password y OAuth. | Credenciales válidas → access + refresh; inválidas → 401 sin filtrar si el email existe. |
| FR-IAM-02 | Refresh y logout. | Refresh rotativo; logout revoca refresh y access (jti) en < 5 s. |
| FR-IAM-03 | `GET /auth/me`. | Devuelve usuario, rol, tenant, permisos y entitlements efectivos. |
| FR-IAM-04 | Verificación de email y reset de password. | Tokens de un solo uso, TTL, rate limit, email transaccional. |
| FR-IAM-05 | MFA opcional (TOTP/WebAuthn) para ADMIN/SUPER_ADMIN. | Se puede activar por usuario; login exige segundo factor. |
| FR-IAM-06 | ABM de usuarios por ADMIN del negocio. | Listar/crear/editar/desactivar usuarios del propio tenant; no puede crear `SUPER_ADMIN` ni salir del tenant. |
| FR-IAM-07 | Asignación de rol y caja. | Rol válido; caja del mismo tenant; no se puede degradar al último ADMIN. |
| FR-IAM-08 | Invitaciones. | Invitación con email, rol, TTL y token de un solo uso; aceptar crea usuario. |
| FR-IAM-09 | Sesiones y revocación. | Listar sesiones activas; revocar una o todas; auditoría. |
| FR-IAM-10 | Política de password y bloqueo. | Mínimo 8, complejidad configurable; lockout temporal por intentos; rate limit por IP+email. |

### 6.2 Tenancy, plan y features

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-TEN-01 | `GET/PATCH /businesses/me`. | Devuelve/edita nombre, slug, branding, timezone, moneda, configuración. |
| FR-TEN-02 | `GET /businesses/me/entitlements`. | Devuelve plan, features y límites efectivos. |
| FR-TEN-03 | Estado de cuenta y bloqueo. | `MOROSO`/`DESACTIVADO` bloquean escrituras con código `DELINQUENT`/`ACCOUNT_DISABLED`. |
| FR-TEN-04 | CRUD de planes (superadmin). | Crear/editar/desactivar `PlanDefinition`; validar JSON de features/límites; auditar. |
| FR-TEN-05 | Overrides por negocio. | Un negocio puede tener features/límites override; se aplican sobre el plan; auditados. |
| FR-TEN-06 | Trial y downgrade. | Trial vencido baja a BASIC de forma determinística y cacheable. |
| FR-TEN-07 | Configuración de impresión. | Leer/editar settings de impresión del tenant. |

### 6.3 Catálogo e inventario

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-CAT-01 | CRUD de productos. | Crear/editar/eliminar con validación; código único por tenant; precio de venta calculado o validado. |
| FR-CAT-02 | Búsqueda y paginación. | Búsqueda por código/código de barras/descripción; cursor; límite máximo 100. |
| FR-CAT-03 | Categorías, subcategorías, marcas y proveedores. | CRUD por tenant; unique por nombre/tenant; no borrar con productos asociados sin política. |
| FR-CAT-04 | Imágenes. | Subida por URL firmada; metadata; límite de tamaño/tipo; ownership por tenant. |
| FR-CAT-05 | Visibilidad de catálogo público. | Toggle por producto; sólo productos con precio > 0 y `catalog=true`. |
| FR-CAT-06 | Importación masiva. | Preview + confirmación; límite de plan; idempotencia por archivo/hash; errores por fila. |
| FR-CAT-07 | Ajuste de precios/stock masivo. | Validación; auditoría; no cruzar tenant. |
| FR-INV-01 | Movimientos de stock. | Toda variación genera `StockMovement` con tipo, cantidad, motivo y actor. |
| FR-INV-02 | Stock negativo. | Bloqueado salvo feature `hasNegativeStock`; validación atómica. |
| FR-INV-03 | Concurrencia. | `UPDATE ... WHERE amount >= ?` o lock; nunca stock negativo por race. |

### 6.4 Ventas

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-SAL-01 | Cotización server-side. | `POST /sales/quote` recibe items/cantidades/descuento y devuelve precios, subtotales, total y validez; el cliente no puede alterar precios. |
| FR-SAL-02 | Procesar venta. | Requiere caja abierta, stock, tenant, plan; crea orden/items/stock/caja en una transacción; idempotente. |
| FR-SAL-03 | Pago dividido. | Dos métodos con montos; la suma debe igualar el total; se registran movimientos por método. |
| FR-SAL-04 | Facturación ARCA en venta. | Si hay CAE, valida feature, grant fiscal y datos; no confía en importes del cliente. |
| FR-SAL-05 | Devolución manual. | Lock de orden; valida cantidades/reintegros; stock/caja; no permite si hay NC. |
| FR-SAL-06 | Edición de venta. | Sólo roles autorizados; no si está facturada; versiona; no rompe devoluciones; recalcula total. |
| FR-SAL-07 | Borrado de venta. | Sólo si no está pagada/facturada o con autorización explícita; soft delete/auditoría. |
| FR-SAL-08 | Historial. | `GET /sales/{id}/history` con versiones, actor, diff y snapshot. |
| FR-SAL-09 | Alcance por rol. | `USER` sólo ve sus ventas; `ADMIN`/`SUPER_ADMIN` ven todo el tenant. |
| FR-SAL-10 | Presupuestos. | Orden `pendiente` sin impacto de stock/caja; convertible a venta. |
| FR-SAL-11 | Idempotencia. | `Idempotency-Key` obligatorio; mismo payload → misma respuesta; payload distinto → 409. |

### 6.5 Caja

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-CSH-01 | CRUD de cajas. | ADMIN; límite `maxCashboxes`; no borrar con sesiones. |
| FR-CSH-02 | Abrir sesión. | Usuario con caja asignada; una OPEN por usuario; feature multi-caja si corresponde; atómico. |
| FR-CSH-03 | Cerrar sesión y Z-report. | Calcula totales, diferencia, métodos; guarda snapshot inmutable; no sobrescribe historial. |
| FR-CSH-04 | Movimientos. | Manuales con tipo/categoría/motivo; idempotentes; auditados. |
| FR-CSH-05 | Consulta filtrada. | Fecha por timezone del negocio; método; paginación; total redondeado. |
| FR-CSH-06 | Arqueo. | Conteo de billetes/monedas; diferencia vs esperado; auditoría. |

### 6.6 Clientes, cuenta corriente y pagos

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-CLI-01 | CRUD de clientes. | Tenant; unique de documento fiscal por tenant; no borrar con órdenes. |
| FR-CLI-02 | Búsqueda/paginación. | Por nombre/tel/email/CUIT; cursor. |
| FR-CLI-03 | Saldo. | Movimientos de saldo con motivo y actor; no update arbitrario. |
| FR-CLI-04 | Venta impaga. | Feature `hasClientLedger`; valida stock/cliente; orden `inpago`; balance; ranking. |
| FR-CLI-05 | Registro de pago. | Idempotente; lock de orden; no overpayment; actualiza balance/paidStatus; voucher opcional. |
| FR-CLI-06 | Edición de orden impaga. | Agregar/editar/quitar items con recálculo de total/stock/balance; locks. |
| FR-CLI-07 | Cancelación. | Revierte stock/balance/ranking; auditoría; no si hay pagos. |

### 6.7 Fiscal / ARCA

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-FIS-01 | Configuración ARCA. | CUIT, razón social, IVA, punto de venta, cert/key cifrados; sólo ADMIN/SUPER. |
| FR-FIS-02 | Certificados. | Generar/importar; cifrado AEAD; key ID/rotación; nunca devolver secreto. |
| FR-FIS-03 | Emisión de factura. | Idempotente; valida datos; llama ARCA con timeout/retry/circuit breaker; guarda CAE y snapshot. |
| FR-FIS-04 | Nota de crédito. | State machine PENDING/AUTHORIZED/REJECTED; idempotencia; conciliación; no duplicar. |
| FR-FIS-05 | Comprobante de pago. | Emisión/retry/estado/reconciliación; attempts auditados. |
| FR-FIS-06 | Grant fiscal. | Token de un solo uso, tenant-bound, TTL; consumido en la venta. |
| FR-FIS-07 | Puntos de venta. | CRUD/validación; no emitir con POS no configurado. |
| FR-FIS-08 | Sandbox/producción. | Configuración separada; nunca credenciales productivas en tests. |

### 6.8 Público

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-PUB-01 | Catálogo por slug. | Sólo productos públicos; plan `hasPublicCatalog`; rate limit por IP/slug. |
| FR-PUB-02 | Detalle de producto. | Valida tenant + plan + `catalog=true`. |
| FR-PUB-03 | Pedido público. | Tenant desde slug; productos/precios server-side; cliente por tenant; orden `pendiente`; no descuenta stock. |
| FR-PUB-04 | Anti-abuso. | Rate limit distribuido, CAPTCHA/honeypot opcional, límites por IP/tenant. |
| FR-PUB-05 | Datos personales. | Minimización, validación, consentimiento y retención. |

### 6.9 Reportes y administración

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-REP-01 | Reporte diario/mensual/anual. | Timezone del negocio; ventas pagas, devoluciones, descuentos, métodos, stock. |
| FR-REP-02 | Rankings. | Por mes/año; tenant. |
| FR-REP-03 | Export. | CSV/XLSX/PDF server-side; límites; auditoría. |
| FR-ADM-01 | Negocios. | Listar/detalle; counts; estado; plan; auditoría. |
| FR-ADM-02 | Estado y pago SaaS. | Cambiar estado; registrar pago; historial. |
| FR-ADM-03 | Promover usuario. | Sólo SUPER_ADMIN; crea negocio; audita; no expuesto sin auth. |
| FR-ADM-04 | Planes. | CRUD; activar/desactivar; no borrar con negocios. |
| FR-ADM-05 | Auditoría. | Listar eventos por tenant/actor/tipo/fecha; inmutable. |
| FR-ADM-06 | Features/entitlements. | Ver y override por negocio; invalidar cache; auditar. |

### 6.10 Realtime, archivos y notificaciones

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| FR-RT-01 | Eventos de dominio. | Outbox en la misma tx; worker publica; al menos una vez; consumidores idempotentes. |
| FR-RT-02 | Canales privados. | `private-orders-{businessId}` con auth; el cliente sólo accede a su tenant. |
| FR-FILE-01 | Uploads. | URL firmada; validación de tipo/tamaño; ownership; antivirus; metadata. |
| FR-FILE-02 | Descargas. | URL firmada con TTL; autorización por tenant. |
| FR-NOT-01 | Email/notificaciones. | Templates; preferencias; reintentos; no bloquear la request. |

---

## 7. Requisitos no funcionales

### 7.1 Seguridad

| ID | Requisito |
|---|---|
| NFR-SEC-01 | Todas las requests autenticadas llevan token firmado; tenant y actor derivados del token. |
| NFR-SEC-02 | Validación estricta de entrada (Pydantic `extra="forbid"`, límites, enums, decimal). |
| NFR-SEC-03 | Consultas parametrizadas; prohibido SQL string interpolation. |
| NFR-SEC-04 | Aislamiento tenant probado con suite dedicada (cross-tenant read/write). |
| NFR-SEC-05 | Rate limit distribuido por IP/usuario/tenant/endpoint. |
| NFR-SEC-06 | CORS allowlist; CSRF para flujo cookie; headers de seguridad. |
| NFR-SEC-07 | Secretos en Docker secrets/KMS; nunca en repo/imagen/logs. |
| NFR-SEC-08 | Cifrado AEAD para cert/key; rotación; key ID. |
| NFR-SEC-09 | Passwords con Argon2id/bcrypt; política; lockout; MFA opcional. |
| NFR-SEC-10 | Auditoría inmutable de auth, admin, dinero, fiscal y usuarios. |
| NFR-SEC-11 | Dependencias escaneadas (pip-audit, Trivy), SAST, secret scanning en CI. |
| NFR-SEC-12 | Logs con redacción de PII/tokens/certificados. |
| NFR-SEC-13 | Archivos: validación de MIME real, tamaño, antivirus, URLs firmadas. |
| NFR-SEC-14 | Protección SSRF en URLs externas (imágenes/webhooks). |

### 7.2 Performance y escalabilidad

| ID | Requisito |
|---|---|
| NFR-PERF-01 | p95 CRUD < 300 ms; venta < 800 ms sin AFIP; reportes < 2 s con índices. |
| NFR-PERF-02 | Paginación cursor en listas; máximo 100 ítems. |
| NFR-PERF-03 | Evitar N+1; bulk inserts/updates; `selectinload` explícito. |
| NFR-PERF-04 | Pool de conexiones dimensionado; timeouts de DB y HTTP. |
| NFR-PERF-05 | API stateless; escala horizontal. |
| NFR-PERF-06 | Cache de entitlements/plan con invalidación por versión. |
| NFR-PERF-07 | Job worker separado para AFIP, emails, exports y outbox. |

### 7.3 Disponibilidad y operación

| ID | Requisito |
|---|---|
| NFR-OPS-01 | Health `/health` y readiness `/ready` (DB; Redis sólo si está configurado). |
| NFR-OPS-02 | Migraciones Alembic como job separado; expand/contract; cero downtime. |
| NFR-OPS-03 | Backups automáticos de PostgreSQL + PITR; restore probado. |
| NFR-OPS-04 | Graceful shutdown; timeouts; reintentos con backoff. |
| NFR-OPS-05 | Logs JSON con request_id, tenant_id, user_id, route, status, latency. |
| NFR-OPS-06 | Métricas Prometheus y trazas OpenTelemetry. |
| NFR-OPS-07 | Alertas por 5xx, latencia, pool, outbox atrasado, AFIP failures. |
| NFR-OPS-08 | Runbooks de incidente, rollback y reconciliación. |
| NFR-OPS-09 | Redis opcional: la API arranca sin Redis; rate limit/cache en memoria para una instancia; Redis para multi-instancia. |

### 7.4 Mantenibilidad

| ID | Requisito |
|---|---|
| NFR-MNT-01 | Monolito modular con límites verificados por `import-linter`. |
| NFR-MNT-02 | OpenAPI 3.1 versionado; diff en CI; cliente TS generado. |
| NFR-MNT-03 | Cobertura de tests de dominio > 80%; 100% de invariantes críticos. |
| NFR-MNT-04 | Tipado estricto (mypy/pyright), Ruff, formateo. |
| NFR-MNT-05 | ADRs para decisiones de arquitectura. |
| NFR-MNT-06 | Sin lógica de negocio en routers; sin SQL en routers. |

### 7.5 Cumplimiento y datos

| ID | Requisito |
|---|---|
| NFR-COMP-01 | Conservación de comprobantes fiscales según normativa. |
| NFR-COMP-02 | Auditoría inmutable de operaciones fiscales. |
| NFR-COMP-03 | Derecho de acceso/export/borrado de datos personales (con retenciones legales). |
| NFR-COMP-04 | Retención configurable; soft delete donde aplique. |
| NFR-COMP-05 | Datos en reposo cifrados (volumen/KMS) y en tránsito TLS. |

---

## 8. Autenticación y autorización

### 8.1 Auth propia desde F1 (Opción A)

- FastAPI es la autoridad de autenticación desde el primer slice.
- `POST /auth/login` valida email/password contra el `User.password` existente (bcrypt).
- Emite:
  - Access JWT HS256, 15 min, `iss=pos-api`, `aud=pos-web`, con `sub`, `business_id`, `role`, `jti`.
  - Refresh token opaco, 30 días, hash SHA-256 en `RefreshToken`, rotativo y con detección de replay.
- El refresh viaja en cookie `httpOnly`/`SameSite=Lax`; el CSRF en cookie legible + header `X-CSRF-Token` (double-submit) para refresh/logout.
- `GET /auth/me` devuelve usuario, negocio y entitlements.
- NextAuth se mantiene en el front hasta que la UI migre; no se construye un puente BFF.
- Para superadmin, los endpoints `/admin/*` reciben `X-Business-Id` explícito, con permiso y auditoría; nunca se acepta en endpoints de negocio.

### 8.2 Evolución de identidad (F9)

- ABM de usuarios, invitaciones, roles/permisos granulares, sesiones y MFA.
- Endurecimiento: Argon2id, lockout, verificación de email, OIDC opcional.
- Si aparece un segundo verificador de tokens, migrar de HS256 a RS256/EdDSA.
- No se reimplementa el login: la base de F1 se extiende.

### 8.3 Reglas de autorización

1. `require_permission("recurso:acción")`.
2. `require_feature("has_afip_billing")` para escrituras fiscalmente sensibles.
3. `require_business_active()` bloquea `MOROSO` y `DESACTIVADO`.
4. `require_same_tenant(resource.business_id)` en el repositorio, no en el router.
5. `SUPER_ADMIN` sólo bypassea tenant en `/admin/*`; nunca en endpoints de negocio.
6. Toda decisión denegada se audita (sin datos sensibles).

---

## 9. Multi-tenancy

- `business_id` es obligatorio en todas las tablas de dominio (ya existe en el schema actual).
- El repositorio base aplica `WHERE business_id = :ctx.business_id` por defecto; un método `unsafe_admin` explícito para superadmin.
- IDs de recursos se validan con `find_one(id, business_id)`; nunca `find_by_id` solo.
- Tests obligatorios: para cada endpoint, un tenant A no puede leer/escribir un recurso de B (404, no 403, para no filtrar existencia).
- Defense in depth opcional: PostgreSQL RLS con `SET LOCAL app.business_id`; se evalúa en F0/F1.
- `Business.slug` es público; `business_id` no se acepta en bodies de endpoints autenticados.

---

## 10. Principios de diseño de la API

| Tema | Decisión |
|---|---|
| Base path | `/api/v1` |
| Formato | JSON; `application/problem+json` para errores |
| Fechas | ISO 8601 UTC (`2026-11-30T12:00:00Z`) |
| Dinero | String decimal (`"1234.50"`) en JSON; `Decimal` en dominio |
| IDs | String; compatibles con `cuid` actuales; nuevos UUIDv7/cuid2 |
| Paginación | Cursor opaco (`next_cursor`), `limit` 1–100 |
| Filtros | Whitelist por endpoint; query params explícitos |
| Orden | Whitelist (`sort=-date,name`) |
| Idempotencia | `Idempotency-Key` en POST financieros; TTL 24 h–7 días |
| Concurrencia | `If-Match`/`version` en recursos editables (F3+) |
| Errores | `type`, `title`, `status`, `detail`, `code`, `request_id`, `errors[]` |
| Rate limit | Headers `X-RateLimit-*`; 429 con `Retry-After` |
| Versionado | Aditivo; deprecación con `Sunset`/`Deprecation` |
| OpenAPI | 3.1; generado y validado en CI |
| Auth | `Authorization: Bearer` (access token de FastAPI); nunca API key en query |
| Tenant | Derivado del token; `X-Business-Id` sólo admin con auditoría |

> El detalle de endpoints está en `05-contratos-api.md`.

---

## 11. Compatibilidad con la UI actual

1. **Fachada Next.** Cada Server Action migrada se convierte en un adaptador delgado:
   - `auth()` → contexto.
   - `apiClient.<operation>()` → FastAPI.
   - mapea errores a `ActionResult` y códigos existentes.
   - mantiene `revalidateTag`/Pusher mientras el módulo no sea dueño de esos efectos.
2. **Contrato estable.** La UI sigue recibiendo `{ success, data } | { error, code }`; no se toca el componente en la primera etapa.
3. **Flags.** `API_<MODULE>_READ`, `API_<MODULE>_WRITE` por entorno/tenant.
4. **Shadow reads.** Para lecturas, llamar API y action, comparar y loguear diferencias; no afectar al usuario.
5. **Single writer.** Para escrituras, un solo path activo; nunca dual-write.
6. **Rollback.** Flag off vuelve a la action; la API queda desplegada sin recibir tráfico.
7. **Realtime.** La API emite eventos; el worker publica Pusher. En transición, la fachada puede seguir disparando Pusher para módulos no migrados.
8. **Impresión.** QZ Tray/PDF siguen client-side; la API sólo provee datos de comprobante.

---

## 12. Datos y migración

### 12.1 Estrategia

- Misma base PostgreSQL al inicio; **un owner por tabla**.
- Alembic baseline sobre el schema actual; Prisma deja de migrar las tablas owned por la API.
- Nombres de tablas/columnas actuales (`"Product"`, `"businessId"`, etc.) se mapean explícitamente; no se renombran hasta F10.
- Migraciones **expand/contract**: agregar columnas/tablas, backfill, cambiar lecturas, eliminar después.
- Sin `DROP`/`RENAME` destructivo antes de F10.
- `SaleReturn` tiene un índice parcial PostgreSQL no declarado en Prisma; Alembic debe crearlo/verificarlo.

### 12.2 Dinero

- Dominio: `Decimal` con cuantización a 2 decimales.
- JSON: string decimal.
- Transición: escribir en columnas `Float` existentes con cuantización; leer y comparar con tolerancia 0.
- Target: `numeric(14,2)` o enteros de centavos; decisión en F0 (ADR-006).
- Prohibido `float` en Python para cálculos monetarios.
- Tests de propiedad: suma de items = total; pagos ≤ total; devoluciones ≤ vendido; redondeo estable.

### 12.3 Entidades nuevas mínimas

- `UserInvitation`, `Role`, `Permission`, `RolePermission`, `UserRole`.
- `Session`/`RefreshToken`, `ApiKey`.
- `AuditEvent`.
- `IdempotencyKey`.
- `OutboxEvent`.
- `BusinessFeatureOverride`.
- `Subscription`, `SubscriptionInvoice`, `Payment`.
- `FileObject`.
- `CashCount`.
- `LedgerEntry` (historial de balance de cliente).

> Detalle y justificación en `04-brechas-y-propuestas.md`.

---

## 13. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Puente de auth mal diseñado | Media | Alto | D-01/D-02 cerradas en F0; tests de replay/expiración; rotación de claves. |
| Diferencias de cálculo de dinero | Alta | Alto | Decimal, tests de propiedad, shadow read, reconciliación. |
| Doble writer durante transición | Media | Alto | Ownership por tabla + flags; code review obligatorio. |
| Pérdida de reglas de negocio al reescribir | Alta | Alto | Tests de contrato extraídos de actions; casos dorados; revisión funcional. |
| AFIP inestable | Alta | Alto | Timeout, retry idempotente, circuit breaker, state machine, conciliación. |
| Realtime duplicado o perdido | Media | Medio | Outbox + worker idempotente; canales privados; fallback Pusher. |
| Performance de reportes | Media | Medio | Índices, read models, paginación, cache; medir antes/después. |
| Complejidad de migración de schema | Media | Alto | Expand/contract; Alembic baseline; backups; staging. |
| Equipo aprende FastAPI/SQLAlchemy | Media | Medio | F0 con pair programming, ADRs, plantillas de módulo. |
| Scope creep (features nuevas) | Alta | Medio | Congelar alcance v1; nuevas features van a backlog posterior. |

---

## 14. Decisiones abiertas

| ID | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| ADR-001 | ¿Auth bridge o FastAPI IdP desde F1? | BFF token / auth propia | **Auth propia desde F1** (Opción A). |
| ADR-002 | ¿Misma DB o DB separada? | Misma DB / schema separado / DB separada | Misma DB con ownership por tabla. |
| ADR-003 | ¿SQLAlchemy async o sync? | Async / sync | Async (FastAPI + I/O). |
| ADR-004 | ¿Pydantic v2 + SQLAlchemy o SQLModel? | SQLAlchemy / SQLModel | SQLAlchemy 2.0 + Pydantic v2. |
| ADR-005 | ¿UUIDv7 o cuid2 para IDs nuevos? | UUIDv7 / cuid2 | UUIDv7 (orden temporal, estándar). |
| ADR-006 | ¿Numeric(14,2) o cents? | Numeric / integer cents | Numeric(14,2) en DB; Decimal en dominio. |
| ADR-007 | ¿Redis obligatorio? | Sí / no | **No en v1**; opcional para multi-instancia. |
| ADR-008 | ¿Worker ARQ, Celery o Dramatiq? | ARQ / Celery / Dramatiq | ARQ cuando exista outbox; perfil `scale`. |
| ADR-009 | ¿Realtime Pusher o WebSocket propio? | Pusher / WS/SSE | Pusher en v1; puerto de eventos para cambiar. |
| ADR-010 | ¿Qué pasa con Prisma? | Convivencia / eliminar | Convivencia hasta F10; luego eliminar. |

---

## 15. Criterios de aceptación global (Definition of Done)

Un módulo se considera migrado cuando:

1. Todos sus endpoints están en OpenAPI y tienen tests de contrato.
2. Tiene tests de integración contra PostgreSQL real (Testcontainers).
3. Tiene tests de aislamiento tenant (A no accede a B).
4. Tiene tests de invariantes de negocio y de idempotencia.
5. La fachada de Next está migrada y la UI funciona sin cambios visibles.
6. El flag de escritura está activo para un tenant canario y luego al 100%.
7. No hay dual-write; el owner de la tabla es la API.
8. Logs/métricas/trazas del módulo están disponibles.
9. Auditoría de operaciones sensibles funciona.
10. Rollback probado (flag off) en staging.
11. Documentación de endpoints y ADRs actualizada.
12. No hay hallazgos P0/P1 abiertos del módulo.

---

## 16. Evolución posterior (no v1)

- API keys y OAuth para integraciones.
- Webhooks salientes con firma y reintentos.
- App mobile.
- Multi-sucursal/depósitos.
- Facturación recurrente y cobros automáticos.
- Data warehouse / BI.
- Multi-moneda y cotizaciones.
- Motor de promociones.
- Firma digital/PDF fiscal avanzado.
