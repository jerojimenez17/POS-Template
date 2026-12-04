# ABM de features para planes

## Situación actual

- `GET /api/v1/admin/features` devuelve un catálogo estático armado en `pos-api/app/modules/admin/feature_catalog.py`.
- Los planes consumen ese catálogo desde la API.
- `PlanDefinition.features` y `PlanDefinition.limits` guardan los valores del plan.
- El ABM de planes ya permite elegir features del catálogo, pero todavía no existe ABM de definiciones de features.

## Objetivo

Que un superadministrador pueda crear, editar, activar y desactivar definiciones de features/límites, y que automáticamente aparezcan en:

- alta/edición de planes;
- detalle de plan;
- plan personalizado por negocio;
- resolución de entitlements.

## Modelo propuesto

```text
FeatureDefinition
  id
  key              único, estable, usado por el código
  label
  description
  kind             boolean | limit
  group
  default_value    JSON
  is_active
  display_order
  created_at
  updated_at
```

`PlanDefinition.features` y `PlanDefinition.limits` siguen siendo JSONB con pares `key: value`. No se acopla el plan a filas de features: si una feature se desactiva, los planes históricos conservan su dato y la resolución efectiva puede ignorarla.

## API propuesta

- `GET /api/v1/admin/features`: catálogo activo para el ABM de planes.
- `GET /api/v1/admin/features?include_inactive=true`: catálogo completo para el ABM.
- `POST /api/v1/admin/features`: crear definición.
- `PATCH /api/v1/admin/features/{id}`: editar label, descripción, default, grupo, orden o estado.
- `DELETE /api/v1/admin/features/{id}`: baja lógica (`is_active=false`), nunca borrado físico.
- Validaciones:
  - `key` inmutable una vez creado.
  - `key` único y con formato `[a-z][a-zA-Z0-9]*`.
  - `kind=boolean` exige default booleano.
  - `kind=limit` exige default numérico entero >= 0.
  - No se puede desactivar una feature que esté referenciada por un plan activo sin confirmación explícita.

## Resolución de entitlements

1. Cargar catálogo activo.
2. Cargar plan asignado y overrides del negocio.
3. Para cada definición activa, resolver `override ?? plan.features[key] ?? default`.
4. Para claves históricas que ya no existen en el catálogo, mantenerlas en el JSON pero no exponerlas en la UI.
5. Auditar cada cambio de definición y cada cambio de plan/overrides.

## Frontend

- Nueva pantalla `Superadmin > Features` con tabla, buscador y filtro activo/inactivo.
- Alta/edición en modal:
  - key, label, descripción, grupo, tipo, default, orden.
  - `key` deshabilitada en edición.
- El ABM de planes deja de tener labels hardcodeados: usa `GET /admin/features`.
- Al desactivar una feature, los planes existentes no se reescriben; se marca como “histórica” en el detalle.
- Los planes custom usan el mismo catálogo.

## Migración

1. Crear tabla `FeatureDefinition`.
2. Sembrar las features/límites actuales desde `feature_catalog.py`.
3. Cambiar `GET /admin/features` para leer de base.
4. Mantener fallback al catálogo estático si la tabla está vacía, para no romper una instalación nueva.
5. Agregar tests de API y UI.

## Orden recomendado

1. Tabla + migración + seed.
2. Endpoints ABM y tests.
3. Pantalla de features.
4. Reemplazar el catálogo estático en el ABM de planes.
5. Agregar claim de entitlements al token y versión de invalidación.
