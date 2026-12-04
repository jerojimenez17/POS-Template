# Migración a API FastAPI — Monolito Modular

> **Estado:** v0.2 — decisiones cerradas y esqueleto F0/F1 creado — 2026-11-30  
> **Base analizada:** POS-Template — Next.js 16, React 19, Prisma 6, PostgreSQL, NextAuth.js v5.  
> **Objetivo:** documentar el AS-IS funcional, diseñar el TO-BE en FastAPI y planificar la migración por módulos sin romper la compatibilidad con la UI actual.

---

## 1. Contenido del paquete

| Documento | Qué responde |
|---|---|
| [01-arquitectura-funcional.md](./01-arquitectura-funcional.md) | Relevamiento de las 119 actions, auth, autorización, multi-tenancy, transacciones, efectos secundarios y hallazgos críticos. |
| [02-prd-api.md](./02-prd-api.md) | PRD de la API: problema, objetivos, alcance, requisitos funcionales/no funcionales, seguridad, compatibilidad y criterios de aceptación. |
| [03-roadmap-migracion.md](./03-roadmap-migracion.md) | Roadmap iterativo F0–F10 con estrategia strangler, ownership de datos, cutover, rollback y pruebas. |
| [04-brechas-y-propuestas.md](./04-brechas-y-propuestas.md) | Casos no cubiertos por las actions actuales: ABM de usuarios, RBAC, features/planes, auditoría, archivos, suscripciones y más. |
| [05-contratos-api.md](./05-contratos-api.md) | Convenciones HTTP, mapa de endpoints v1, errores, idempotencia, paginación y ejemplos. |
| [06-decisiones.md](./06-decisiones.md) | Registro de decisiones D-01…D-15: auth propia, Redis opcional, Docker local, primer slice y migraciones. |

El esqueleto ejecutable vive en `POS-Jero/pos-api` (hermano de `POS-Template`). Implementa el primer slice: auth standalone, tenancy, products read, health y migraciones.

---

## 2. Resumen ejecutivo

### 2.1 Magnitud del AS-IS

| Métrica | Valor |
|---|---|
| Archivos de actions | 39 |
| Exports (actions, helpers y tipos) | 119 |
| Líneas de código en `src/actions` | ~8.678 |
| Dominios funcionales identificados | 12 |
| Modelos Prisma | 27 |
| Roles | `SUPER_ADMIN`, `ADMIN`, `USER` |
| Estrategia de sesión | JWT de NextAuth v5, enriquecido desde DB en cada request |
| Multi-tenancy | `businessId` en el `WHERE` de cada consulta |
| Planes | `BASIC`, `PRO`, `ENTERPRISE`, `DEMO`, `CUSTOM` (`PlanDefinition` + seeds) |

### 2.2 Conclusión del relevamiento

El sistema ya tiene una separación funcional razonable por dominios (`sales/`, `stock/`, `ledger/`, etc.), pero **la lógica de negocio vive acoplada a Server Actions**: autenticación, gates, transacción, cache, Pusher, impresión y reglas fiscales conviven en el mismo archivo. Eso hace que la migración no sea “mover endpoints”, sino **extraer casos de uso con contratos explícitos**.

Los tres riesgos que más condicionan la migración son:

1. **Aislamiento multi-tenant incompleto.** Varias operaciones aceptan IDs o `businessId` del cliente y actualizan por ID sin filtrar por tenant. Hay paths P0 explotables (venta, pedido público, promoción de usuarios).
2. **Integridad financiera delegada al cliente.** `processSaleAction` confía en precios, subtotales y total enviados por el navegador; el servidor no recalcula el carrito.
3. **Autenticación.** La API necesita su propia autoridad de auth. Se decidió **auth standalone en FastAPI desde F1** (Opción A), validando contra `User.password` (bcrypt) y emitiendo access JWT + refresh rotativo. NextAuth se mantiene en el front hasta migrar la UI.

### 2.3 Decisiones aceptadas

| ID | Decisión | Detalle |
|---|---|---|
| D-01 | Redis **opcional** | Default en memoria + PostgreSQL; `--profile scale` agrega Redis + worker. |
| D-02 | Docker dev | `db + api + migrate`; Redis/worker opcionales. |
| D-03 | **Auth propia en FastAPI** | Sin puente BFF; NextAuth se mantiene en el front hasta migrarlo. |
| D-04 | Tokens | Access JWT 15 min + refresh opaco 30 días, rotativo, cookie `httpOnly`. |
| D-05 | DB/ownership | Misma PostgreSQL; un writer por tabla; primer slice read-only. |
| D-06 | Migraciones | Alembic baseline desde Prisma + `RefreshToken`; `stamp` en DB existente. |
| D-07 | Dinero | `Decimal` en dominio, string decimal en JSON. |
| D-08 | IDs | `cuid` existentes; UUIDv7 para nuevos. |
| D-09 | Stack | FastAPI + SQLAlchemy async + asyncpg + Pydantic v2 + Alembic. |
| D-10 | API | `/api/v1`, RFC 7807, cursor, OpenAPI 3.1, CORS allowlist. |
| D-11 | Primer slice | Auth + tenancy + products read + health. |
| D-12 | Front | API standalone; `POS_API_URL` después. |
| D-13 | Seguridad | Tenant desde token; 404 cross-tenant; secretos fail-fast; CSRF. |
| D-14 | Tests | PostgreSQL real; Redis no requerido. |
| D-15 | Observabilidad | Logs JSON + request_id; health/ready. |
| D-16 | Secretos | Docker secrets + `.env` gitignored; sin defaults. |

> El detalle, motivos y consecuencias está en [06-decisiones.md](./06-decisiones.md).

---

## 3. Principios de la migración

1. **Strangler Fig, no big bang.** La UI sigue funcionando; cada módulo se mueve cuando su contrato, pruebas y rollback están listos.
2. **Contrato primero.** OpenAPI 3.1 es la fuente de verdad; el cliente TypeScript se genera desde el contrato.
3. **Un writer por tabla.** Durante la convivencia, Next y FastAPI no escriben la misma tabla.
4. **Seguridad por defecto.** Tenant derivado del token, nunca del body; validación estricta; mínimo privilegio; auditoría de operaciones sensibles.
5. **Reglas de negocio preservadas.** La API reproduce las invariantes actuales (caja abierta, stock, límites, fiscal), pero **no reproduce sus vulnerabilidades**.
6. **Observabilidad desde el día uno.** `request_id`, `tenant_id`, `user_id`, latencia, errores y trazas en cada request.
7. **Rollback barato.** Migraciones expand/contract; flags por módulo y por tenant; la versión vieja sigue desplegada hasta el cutover.

---

## 4. Qué NO es este plan

- No es una reescritura de la UI ni un cambio de framework de frontend.
- No es una migración a microservicios. Es un **monolito modular** con límites internos verificables.
- No es un big bang de autenticación. La API tiene auth propia desde F1; NextAuth se mantiene en el front hasta migrar la UI.
- No cambia las reglas de negocio fiscales ni la integración con ARCA en la primera fase.
- No elimina Prisma de inmediato. Prisma queda para las tablas aún no migradas.

---

## 5. Estado y próximo paso

1. Decisiones D-01…D-16 cerradas en [06-decisiones.md](./06-decisiones.md).
2. Esqueleto F0/F1 + seed desde la DB local del POS + integración con PostgreSQL.
3. F2 completo: catálogo, metadatos, imágenes, lookup/precios, bulk e inventario.
4. F3 completo: quote, venta idempotente, lecturas, edición/borrado, devoluciones,
   historial y presupuestos.
5. F4 completo: cajas, sesiones, movimientos, Z-Report y arqueo en `zReport`.
6. F5 completo: clientes, `LedgerEntry`, ajustes/historial de saldo, ventas
   impagas, pagos idempotentes y edición de ítems. Migraciones `0005_client_ledger`
   y `0006_numeric_money` (`NUMERIC(38,26)`).
7. F6 completo: certificados cifrados, facturas, notas de crédito y payment
   vouchers vía proveedor ARCA `mock`/`http`; gateway real requiere env.
8. F7 completo: catálogo público y pedidos sin descuento de stock.
9. F8 completo: reportes diario/período, rankings, stock, caja y export CSV.
10. F9 completo: registro/aprobación, RBAC, OIDC, overrides, historial de pagos
    y desactivación. Invitaciones/MFA quedaron out of scope por decisión.
11. Antes del cutover desde el front, corregir los P0 del AS-IS de
    `01-arquitectura-funcional.md` §11.
12. Siguiente: fachada Next/cutover y F10 (decommission/hardening); el backend
    ya expone los contratos para preparar la migración.
13. Cuando el front se conecte: `POS_API_URL=http://localhost:8000`.

> Redis/worker quedan en el perfil `scale`; no son requisitos del primer approach.
