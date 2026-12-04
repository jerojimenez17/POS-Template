# Plan de features y entitlements de la plataforma

## Estado actual

La API es la fuente de verdad:

- `GET /api/v1/admin/features` expone el catálogo de features y límites.
- `PlanDefinition.features` y `PlanDefinition.limits` guardan la configuración del plan.
- `Business.feature_overrides` y `Business.limit_overrides` permiten excepciones por negocio.
- `GET /api/v1/businesses/me/entitlements` devuelve los valores efectivos.
- Los planes custom se guardan como `PlanDefinition` con nombre `CUSTOM_<businessId>` y quedan asignados al negocio.

El frontend de Superadmin consume el catálogo de la API. No hay una lista de features duplicada en el bundle para el alta/edición de planes.

## Próxima etapa: entitlements en el token

1. Al emitir el token, resolver `plan + overrides` y agregar un claim compacto `entitlements`.
2. Mantener `GET /businesses/me/entitlements` como fallback y para refresco.
3. Firmar el token con versión (`ent_version`) y rotar/invalidar cuando cambie un plan o override.
4. El frontend lee el claim; no hace una llamada extra para cada feature gate.
5. La API sigue validando permisos y límites en servidor: el token nunca reemplaza la autorización.

## Reglas

- Una feature nueva se agrega al catálogo de API y aparece automáticamente en la UI de planes.
- Los planes se desactivan, no se eliminan.
- Un plan custom pertenece a un negocio y no se ofrece como plan global.
- Los overrides se muestran como diferencias contra el plan y se auditan.
- Cambios de plan/overrides invalidan la caché de entitlements y la versión del token.

## Orden de implementación

1. Catálogo API (implementado).
2. Planes globales y custom (implementado).
3. Dashboard y administración de negocios (implementado).
4. Claim de entitlements en token + invalidación por versión.
5. Migrar gates del frontend a lectura del claim y dejar la API como autoridad final.
