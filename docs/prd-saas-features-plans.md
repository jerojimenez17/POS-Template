# PRD y Roadmap — Planes, features y límites por negocio

## 1. Resumen

El objetivo es convertir la administración de planes en un control plane SaaS real:

- cada negocio tiene un único plan activo;
- cada plan define funcionalidades y límites;
- un negocio puede tener un plan global o un plan custom exclusivo;
- el backend valida cada feature y cada límite;
- el frontend recibe los entitlements para ocultar/mostrar UI;
- el negocio solo puede operar sobre su propio tenant;
- el superadmin administra planes, cuentas y funcionalidades sin mezclarse con la operación del negocio.

## 2. Estado actual

### Lo que existe

- `FeatureDefinition`, `PlanFeature` y `PlanLimit` como fuente de verdad normalizada.
- `Business.feature_overrides` y `Business.limit_overrides` como overrides legacy.
- Resolución efectiva en `tenancy/service.py` con caché versionada de 60 segundos.
- Plan custom por negocio con nombre `custom_<nombre_del_negocio>`.
- Catálogo de features ABM en API (`admin/feature_catalog.py` como fallback).
- Superadmin puede crear/editar/desactivar planes, asignar planes y crear planes custom.
- Features validadas en backend:
  - `hasAfipBilling`;
  - `hasClientLedger`;
  - `hasPublicCatalog`;
  - `hasMultiCashbox`;
  - `hasNegativeStock`;
  - `hasSupplierFilter`;
  - `hasBudget`;
  - `hasProductImages`.
- Límites validados en backend:
  - `maxUsers`;
  - `maxProducts`;
  - `maxCashboxes`;
  - `maxClients`;
  - `dailySalesLimit`;
  - `dailyProductsLimit`;
  - `dailyClientsLimit`;
  - `dailyRevenueLimit`;
  - `maxProductImages`.

### Brechas actuales

- Las alertas se muestran en API/UI, pero todavía no hay notificaciones externas (email/webhook) ni histórico de uso.
- No hay gráficos históricos de consumo por negocio.

## 3. Objetivos

1. Catálogo único y administrable de features.
2. Planes globales y planes custom por negocio.
3. Límites numéricos y monetarios por plan.
4. Resolución determinística de entitlements.
5. Validación de features y límites en backend.
6. Entitlements disponibles en el token para UX.
7. Separación estricta entre SaaS y tenant.
8. ABM de features y planes desde Superadmin.
9. Auditoría de cambios.
10. Migración compatible con los datos actuales.

## 4. No objetivos inmediatos

- La facturación automática no bloquea las fases 0–5; se detalla en `next-steps/prd-billing-subscriptions.md` y será una mejora prioritaria posterior.
- No implementar marketplace de planes.
- No permitir que un ADMIN de negocio edite su plan o sus límites.
- No implementar impersonación de negocios.
- No borrar físicamente planes ni features.

## 5. Modelo de dominio recomendado

### FeatureDefinition

Catálogo global de funcionalidades.

```text
FeatureDefinition
  id
  key                 único e inmutable
  label
  description
  kind                boolean | limit
  group
  default_value       JSON
  is_active
  display_order
  created_at
  updated_at
```

Reglas:

- `key` no se renombra.
- Una feature no se elimina: se desactiva.
- `kind=boolean` exige default booleano.
- `kind=limit` exige default numérico entero >= 0.
- Los planes históricos conservan la referencia aunque la definición esté inactiva.

### PlanDefinition

```text
PlanDefinition
  id
  name
  description
  is_active
  is_default
  is_custom
  owner_business_id   null para planes globales
  version             incrementa al cambiar configuración
  created_at
  updated_at
```

Reglas:

- Un plan global puede asignarse a muchos negocios.
- Un plan custom pertenece a un solo negocio.
- Solo puede existir un plan custom activo por negocio.
- Un plan asignado no se elimina; se desactiva.
- El plan default no puede desactivarse sin elegir otro default.

### Configuración de plan

Recomendación: normalizar la configuración para poder administrarla y consultarla.

```text
PlanFeature
  plan_id
  feature_id
  enabled

PlanLimit
  plan_id
  feature_id
  value
```

La configuración normalizada es la única fuente de verdad. Las columnas JSON `features`/`limits` se eliminaron en `0017_plan_config_cleanup`.

### Business

```text
Business
  plan_id
  entitlements_version
```

- `plan_id` reemplaza la ambigüedad de plan + overrides.
- Los overrides legacy se migraron a planes custom en `0019_migrate_business_overrides`.
- `entitlements_version` se incrementa cuando cambia el plan, una feature o un límite.
- Los checks de límites por tenant se serializan con advisory locks de PostgreSQL.

## 6. Catálogo de features

### Features actuales

| Key | Label | Estado |
|---|---|---|
| `hasAfipBilling` | Facturación ARCA | Backend |
| `hasPublicCatalog` | Catálogo público | Backend |
| `hasClientLedger` | Cuenta corriente | Backend |
| `hasMultiCashbox` | Múltiples cajas | Backend |
| `hasSupplierFilter` | Filtro por proveedor | Backend |
| `hasBudget` | Presupuestos | Backend |
| `hasNegativeStock` | Stock negativo | Backend |
| `hasProductImages` | Imágenes de productos | Backend |

### Features nuevas propuestas

| Key | Label | Impacto |
|---|---|---|
| `hasAdvancedReports` | Reportes avanzados | Reportes/exportaciones |
| `hasAuditLog` | Auditoría para el negocio | Historial de cambios |
| `hasMultipleBranches` | Sucursales | Solo si se modela sucursal |

`hasProductImages` ya está aplicada en:

- alta/edición de producto;
- endpoint de subida de imágenes;
- eliminación y lectura de imágenes;
- límite `maxProductImages` por producto.

## 7. Límites

### Límites actuales

| Key | Tipo | Estado |
|---|---|---|
| `maxUsers` | entero | Backend |
| `maxProducts` | entero | Backend |
| `maxCashboxes` | entero | Backend |
| `maxClients` | entero | Backend |
| `dailySalesLimit` | entero | Backend |
| `dailyProductsLimit` | entero | Backend |
| `dailyClientsLimit` | entero | Backend |
| `dailyRevenueLimit` | moneda | Backend |
| `maxProductImages` | entero | Backend |

### Límites nuevos recomendados

| Key | Tipo | Motivo |
|---|---|---|
| `maxSuppliers` | entero | Control de catálogo y filtro por proveedor |
| `maxCategories` | entero | Crecimiento del catálogo |
| `maxBrands` | entero | Crecimiento del catálogo |
| `maxMonthlyInvoices` | entero | Costo fiscal/ARCA por volumen |
| `maxMonthlyRevenue` | moneda | Planes comerciales por facturación |
| `maxStorageMb` | entero | Imágenes y archivos |

Para la primera etapa alcanza con:

- usuarios;
- productos;
- cajas;
- clientes;
- ventas diarias;
- facturación diaria;
- imágenes por producto.

## 8. Resolución de entitlements

Algoritmo:

1. Cargar `Business.plan_id` y `entitlements_version`.
2. Cargar plan activo; si es custom, validar `owner_business_id`.
3. Cargar `PlanFeature` y `PlanLimit`.
4. Cruzar con `FeatureDefinition` activo.
5. Para keys históricas inactivas, conservar el valor pero no exponerlo en UI.
6. Devolver:

```json
{
  "plan_id": "...",
  "plan_name": "PRO",
  "source": "plan|custom|fallback",
  "version": 12,
  "features": {
    "hasAfipBilling": true,
    "hasProductImages": false
  },
  "limits": {
    "maxUsers": 5,
    "maxProducts": 1000,
    "dailyRevenueLimit": 500000
  }
}
```

- Cachear por `business_id + version`.
- Invalidar al cambiar plan, feature o límite.
- Si el plan no existe, aplicar fallback BASIC y registrar alerta.

## 9. Token y frontend

### Recomendación

Incluir en el access token un claim compacto de entitlements:

```json
{
  "ent_v": 12,
  "plan": "PRO",
  "features": ["hasAfipBilling", "hasClientLedger"],
  "limits": {
    "maxUsers": 5,
    "maxProducts": 1000
  }
}
```

Pero con una regla central:

> El token sirve para UX. La autorización backend se resuelve siempre contra la fuente de verdad.

Esto evita que un token viejo, cacheado o manipulado habilite una operación.

### Flujo

- Login, refresh y `/auth/me` devuelven entitlements.
- `useEntitlements()` lee el claim para mostrar/ocultar.
- El backend usa `require_entitlement(feature)` y `enforce_limit(limit, current)`.
- Al cambiar plan/feature/límite:
  - incrementar `entitlements_version`;
  - invalidar caché;
  - opcionalmente rechazar tokens con `ent_v` viejo y forzar refresh;
  - el frontend puede recibir `401 ENTITLEMENTS_STALE` y renovar sesión.
- Si el token crece demasiado, usar bitmask o feature keys comprimidas; no bloquear la UI por tamaño.

## 10. Enforcement backend

Cada vertical mantiene la responsabilidad de sus reglas, pero usa un guard central:

```text
require_entitlement("hasProductImages")
enforce_limit("maxProducts", current_count)
enforce_limit("dailyRevenueLimit", today_revenue + new_sale)
```

Matriz mínima:

| Feature/límite | Módulo |
|---|---|
| `hasAfipBilling` | `fiscal` |
| `hasPublicCatalog` | `public` / catálogo público |
| `hasClientLedger` | `clients`, `unpaid` |
| `hasMultiCashbox` | `cash` |
| `hasSupplierFilter` | `catalog` y filtros de productos |
| `hasBudget` | `unpaid`/presupuestos |
| `hasNegativeStock` | `sales`, `catalog` |
| `hasProductImages` | `catalog`/media |
| `maxUsers` | `identity/user_service` |
| `maxProducts` | `catalog` (individual y bulk) |
| `maxCashboxes` | `cash` |
| `maxClients` | `clients` |
| `dailySalesLimit` | `sales` |
| `dailyProductsLimit` | `catalog` |
| `dailyClientsLimit` | `clients` |
| `dailyRevenueLimit` | `sales` |
| `maxProductImages` | `catalog/media` |

Los checks deben ejecutarse dentro de la misma transacción que crea el recurso, con lock o actualización atómica del contador de uso.

## 11. API propuesta

### Superadmin

- `GET /api/v1/admin/features`
- `POST /api/v1/admin/features`
- `PATCH /api/v1/admin/features/{id}`
- `POST /api/v1/admin/features/{id}/deactivate`
- `GET /api/v1/admin/plans`
- `POST /api/v1/admin/plans`
- `PATCH /api/v1/admin/plans/{id}`
- `POST /api/v1/admin/plans/{id}/deactivate`
- `PUT /api/v1/admin/businesses/{id}/plan`
- `PUT /api/v1/admin/businesses/{id}/custom-plan`
- `GET /api/v1/admin/businesses/{id}/entitlements`
- `GET /api/v1/admin/businesses/{id}/admins`
- `POST /api/v1/admin/businesses/{id}/admins`
- `POST /api/v1/admin/businesses/{id}/admins/{user_id}/deactivate`

### Negocio

- `GET /api/v1/businesses/me/entitlements`
- `GET /api/v1/auth/me` con entitlements
- Recursos existentes con guards de feature/límite.

### Público

- El catálogo público solo responde si `hasPublicCatalog` está activo para ese negocio.
- Nunca debe exponer datos de otro tenant.

## 12. Superadmin y separación SaaS/tenant

- Superadmin no es usuario de negocio.
- Superadmin usa `/admin/*` con `business_id` explícito solo en endpoints administrativos.
- Los endpoints de negocio toman `business_id` del token, nunca del body.
- El negocio no puede listar, modificar ni inferir otros tenants.
- Planes globales y planes custom quedan separados.
- Los cambios de plan/feature/límite se auditan con actor, antes/después y request ID.
- Un plan custom no puede asignarse a otro negocio.

## 13. Roadmap

### Fase 0 — Preparación

- Crear `FeatureDefinition`, `PlanFeature`, `PlanLimit`.
- Seed del catálogo actual.
- Migrar planes y custom planes.
- Mantener lectura de JSON como fallback.
- Tests de migración y compatibilidad.

**Salida:** catálogo persistido y planes actuales funcionando.

### Fase 1 — ABM de features y planes

- API CRUD de features.
- API de planes con configuración normalizada.
- Frontend Superadmin:
  - listado, búsqueda y filtro de features;
  - alta/edición/baja lógica;
  - editor de planes dinámico;
  - detalle de plan en modal.
- Validaciones de `key`, tipo, defaults y duplicados.

**Salida:** una feature nueva aparece en el editor de planes sin deploy.

### Fase 2 — Entitlements y token

- `Business.plan_id` y `entitlements_version`.
- Resolución central con caché.
- Claim de entitlements en token.
- `/auth/me` y refresh actualizados.
- `useEntitlements()` en frontend.
- Invalidación por versión.

**Salida:** frontend muestra/oculta por plan; backend no depende del token para autorizar.

### Fase 3 — Enforcement completo

- [x] Guards en cada módulo.
- [x] `dailyRevenueLimit`.
- [x] `hasProductImages` y `maxProductImages`.
- [x] Validación de límites concurrentes con advisory locks.
- [x] Decremento de consumo diario al eliminar ventas.
- [x] Tests negativos por feature y límite.

**Salida:** ninguna operación fuera de plan puede completarse desde API.

### Fase 4 — Control plane SaaS

- [x] Dashboard de uso por plan/feature.
- [x] Detalle de negocio con plan, admins y estado.
- [x] Alta/baja de administradores.
- [x] Plan assignment/custom desde el detalle.
- [x] Alertas de límites cercanos.
- [ ] Auditoría visible en dashboard.

### Fase 5 — Hardening y escala

- RLS opcional como defensa adicional.
- Rate limiting por tenant.
- Versionado de planes y rollback.
- [x] Migración de overrides legacy.
- [x] Observabilidad de uso, límites y alertas.
- [ ] Notificaciones externas de alertas.
- Documentación de operación.

## 13.1 Prioridades posteriores acordadas

Las fases 0–5 dejan la base de planes, features, límites y entitlements. Después se trabajará este portafolio:

| Orden | Iniciativa | Cuándo | PRD |
|---|---|---|---|
| 1 | Confiabilidad fiscal ARCA | Próximo paso al cerrar este PRD | `next-steps/prd-arca-reliability.md` |
| 2 | Facturación y suscripciones | Mejora prioritaria a introducir | `next-steps/prd-billing-subscriptions.md` |
| 3 | Seguridad y aislamiento multi-tenant | Mejora a introducir, parte del hardening | `next-steps/prd-security-tenant-isolation.md` |
| 4 | Observabilidad, soporte y salud de clientes | Mejora a introducir | `next-steps/prd-observability-support.md` |
| 5 | Onboarding self-service, registro y pago | Diferido hasta definir portal de presentación y demos | `next-steps/prd-onboarding-self-service.md` |
| 6 | Sucursales, compras y analítica avanzada | Futuro | `next-steps/prd-operations-and-analytics.md` |

Reglas de secuencia:

- ARCA se atiende primero porque una caída fiscal bloquea la operación del negocio.
- Billing no espera a tener terminado todo el portal comercial; puede implementarse con un flujo interno de suscripciones.
- Seguridad y observabilidad se construyen junto con el control plane, no al final.
- El registro público, pago y aprobación del superadmin quedan explícitamente diferidos hasta que exista el portal de presentación/demos.
- Operación y analítica se mantienen en un PRD separado para no mezclar el core fiscal/tenant con módulos de negocio grandes.

## 14. Criterios de aceptación

- Un negocio tiene un plan activo y un solo conjunto efectivo de entitlements.
- Cambiar plan actualiza features y límites de inmediato en backend.
- El frontend refleja el cambio sin esperar un deploy.
- Un endpoint protegido devuelve `403` si la feature no está habilitada.
- Un límite devuelve `409 LIMIT_EXCEEDED` y no crea el recurso.
- Un negocio no puede acceder a datos de otro negocio.
- Un plan custom no puede asignarse a otro negocio.
- Desactivar un plan no borra su historial.
- Toda modificación de plan/feature queda auditada.
- Los tests cubren feature activa/inactiva, límite exacto, límite excedido y concurrencia.

## 15. Riesgos y decisiones abiertas

- JSON vs tablas normalizadas: recomiendo normalizar y dejar JSON como snapshot temporal.
- Tamaño del token: incluir features y límites, pero el backend siempre resuelve desde DB.
- Tokens viejos: definir si se rechazan por `ent_v` o si solo se refresca la UI.
- Un solo plan custom por negocio: sí, con constraint único.
- Planes con precio: fuera de este PRD; se resolverá con billing.
- Límite de facturación: definir si es monto cobrado, facturado o ambos.
- Imágenes: definir si el límite es por producto, por negocio o por almacenamiento total.
- Migración de overrides: convertir a custom plan o mantenerlos como excepción temporal.

## 16. Recomendación final

Implementar primero el catálogo normalizado + entitlements versionados + enforcement backend. El token debe ser una optimización de UX, no la autorización. La UI de Superadmin debe consumir el catálogo desde la API y nunca duplicar keys en el frontend. La separación SaaS/tenant debe quedar garantizada por el principal del token y por tests de aislamiento, no solo por ocultar botones.
