# Sucursales por Business — plan de implementación

> **Supersedido para implementación.** El alcance actual incorpora selector global, reportes filtrados y stock opcional por sucursal/producto. Seguir `ODD.md`; este roadmap corresponde al primer diseño, con stock compartido únicamente.

## Propósito y límites

Roadmap técnico para la etapa posterior a la especificación. Este entregable de arquitectura no implementa código, schema o pruebas. La implementación deberá seguir el orden indicado, revisar el árbol vigente y ampliar el inventario de archivos si aparecen nuevas rutas de operación.

### Restricciones invariables

- No crear ni editar archivos bajo `prisma/migrations/`; no ejecutar `prisma migrate deploy`.
- Cambios Prisma solo aditivos en `prisma/schema.prisma`; referencias `branchId` opcionales y datos existentes sin backfill.
- Se permiten en la etapa de implementación `npx prisma generate` y `npx prisma db push`, pero `db push` sincroniza todo el schema actual (no un subconjunto feature), puede resolver drift ajeno a sucursales y potencialmente modificar estructuras no relacionadas. Antes de ejecutarlo: revisar la diferencia schema↔DB en un clon/staging, explicar cada operación propuesta, confirmar backup restaurable y aprobación. No pasar flags de data-loss ni reset. Inspeccionar y probar antes de aplicar a cualquier entorno compartido.
- No cambiar inventario global `Product.amount`, fiscalidad Business, ni `OrderItem.price` como snapshot de venta. No borrar ni retroasignar información al apagar el flag.
- Reutilizar patrones de Next.js App Router, Server Actions, Zod, Prisma y Vitest existentes. Toda autorización es server-side, no depende de ocultar UI o de un snapshot de sesión potencialmente viejo.

## Interfaces/decisiones para cerrar al iniciar implementación

1. Confirmar si `Order.sellerId` se incorpora como referencia opcional a `User`. La recomendación es **sí**: `Order.seller` es texto libre y no acredita quién actuó; usar `sellerId` derivado de `auth()` mantiene el texto legacy y permite auditoría/filtros. De omitirse, documentar cómo se audita el actor de ventas sin confiar en `seller` del payload.
2. Revisar el editado manual/efímero de precio durante una venta en `BillButtons`/`PriceEditInput`: diferenciar claramente precio de catálogo del override persistente de branch y conservar el comportamiento existente de excepciones manuales. El servidor define y valida el precio final que guarda en `OrderItem.price`.
3. Confirmar si sucursal inactiva se oculta de operaciones pero continúa en historia/consolidado (recomendado), y validar política para cambiar la asignación de un vendedor que tiene una sesión de sucursal abierta (bloquear el cambio hasta cerrar sesión).
4. Inspeccionar esquemas Zod existentes en `src/schemas/index.ts`, estructura real de `src/actions/stock.ts` (barrel/implementación delegada) y componentes/rutas de usuarios, reportes, returns, exports y ventas; añadirlos a este plan sin duplicar filtros en la UI.
5. Definir integración para los caminos auxiliares que crean órdenes (p.ej. catálogo público, presupuestos, billing interno y seed de deudas): cada ruta debe clasificarse como venta branch-scoped, cotización sin efectos o proceso administrativo legacy. No asumir que todo `order.create()` sea una venta POS.

## Fases de trabajo

### Fase 0 — inventario, contratos y fixtures de compatibilidad

**Objetivo:** no empezar schema/UI sin tener identificados todos los límites de datos y operaciones.

- Releer `AGENTS.md`, `prisma/schema.prisma`, `ai/features/business-branches/SPEC.md` y código actual de los paths listados abajo en el commit que se implementará.
- Buscar toda lectura/escritura de `order.create`, `cashboxSession.create`, `Product.salePrice`, `Product.amount`, `OrderItem.price`, `cashboxSessionId`, `cashboxId`, `businessId` y funciones públicas que devuelven productos/órdenes/cajas.
- Crear matriz de rutas: `USER`, `ADMIN`, `SUPER_ADMIN`, feature OFF/ON, sucursal elegida/asignada/legacy-null, caja con/sin sucursal, venta pagada/ledger/orden pendiente y lector histórico. Identificar quién puede ver y mutar cada entidad.
- Fijar fixtures de legacy sin branch que certifiquen el comportamiento actual antes de añadir los filtros; anotar que no hay backfill.
- Acordar tratamiento de precios manuales de POS y vendedor sin asignación; criterios de la SPEC son autoridad.

**Salida verificable:** listado de todas las acciones/rutas/componentes que crean o consultan venta, stock, precio, caja y sesión, y matriz aceptada para null legacy y branch activo.

### Fase 1 — schema aditivo y resolución de base de datos

**Archivos principales:** `prisma/schema.prisma`.

- Añadir `BusinessFeatures.hasBranches Boolean @default(false)`.
- Añadir `Branch` con Business FK, nombre, timestamps y unicidad `[businessId, name]`; status activo solo si queda aprobado.
- Añadir `BranchProductPrice` con referencias, precio y unicidad `[branchId, productId]`.
- Añadir `branchId String?` y relaciones/índices según SPEC en `User`, `Order`, `CashBox`, `CashboxSession`; `sellerId String?` y relación `Order`↔`User` si se confirma.
- Mantener todos los campos nulos por defecto, y no agregar `@default` que asigne registros históricos a una sucursal. No tocar `Product.amount`, `Product.salePrice`, `Order.seller`, `OrderItem.price` o configuración fiscal.
- Revisar qué restricciones compuestas puede representar Prisma para asegurar que branch y entidad pertenecen al mismo Business. Implementar el máximo de integridad relacional posible y validar siempre el resto en transacciones server-side.
- Ejecutar `npx prisma generate` en la fase aprobada y resolver errores de tipos/relaciones.
- **DB push es un gate, no un paso rutinario:** comparar schema actual completo contra DB real/clon, revisar potencial drift externo, evaluar salida de `npx prisma db push` en entorno descartable primero, hacer backup verificable y aprobación explícita. Rechazar/resetear proceso si propone operaciones destructivas o no explicadas. No generar migraciones como alternativa de rutina ni usar `migrate deploy`.

**Pruebas/revisión:** validate/generate de Prisma y comparación de consulta antes/después sobre fixture de datos legacy; comprobar todos los IDs quedan con branch null y precios/stock/sesiones se conservan.

### Fase 2 — feature flag y autorización reutilizable

**Archivos principales:**

- `src/actions/superadmin.ts`
- `src/app/superadmin/businesses/[id]/features/page.tsx`
- `src/app/superadmin/businesses/[id]/features/FeaturesForm.tsx`
- `src/types/next-auth.d.ts`, `auth.ts`, si los tipos/fallbacks existentes lo requieren
- Nuevo `src/lib/server/branch-context.ts` o helper server-only equivalente
- `src/schemas/index.ts` y posiblemente `src/actions/branches.ts`

**Trabajo:**

- Añadir valor por defecto `hasBranches=false` donde se construye fallback de `BusinessFeatures` y en tipos de sesión/features si están enumerados. No lo incluir en `PRESETS`; al aplicar un preset, mantener el valor actual del switch, no cambiarlo.
- Añadir switch `Sucursales` al control de `SUPER_ADMIN` y propagarlo en payload. La acción valida el rol desde `auth()` y conserva la autoridad de `SUPER_ADMIN` solamente.
- Para mutaciones de sucursal, obtener usuario/rol/business desde sesión y revalidar Business/feature desde DB; no considerar JWT actual como fuente autoritativa del flag.
- Crear helper que resuelva actor con IDs confiables, branch requerida/opcional, estado activo y pertenencia a Business; generar filtros Prisma de usuario/admin centralizados. El helper no sustituye las validaciones de cada acción pública.
- Aplicar validación Zod a IDs/nombres/precios antes de consultas/escrituras. Mensajes no deben revelar datos de otro Business.
- Crear/editar/desactivar Branch y asignar `USER` desde interfaz de admin apropiada (reutilizar gestión de usuarios existente si hay formulario compatible; de otro modo añadir pantalla bajo `src/app/(protected)/admin/branches/`). No reescribir asignaciones antiguas como default.

**Pruebas:** acceso sin sesión/USER/ADMIN/SUPER_ADMIN al flag; presets; ausencia de BusinessFeatures; feature flag fresco aunque session snapshot esté desactualizado; tenant y branch externo; vendedor sin branch; legacy sin branch en modo OFF.

### Fase 3 — asignaciones, precios y selección de contexto POS

**Archivos principales:**

- Nuevo/extendido `src/actions/branches.ts` y validaciones de `src/schemas/index.ts`
- `src/actions/stock.ts` (confirmar si es barrel), `src/actions/stock/products.ts`, `src/actions/stock/bulk.ts`, `src/actions/stock/ranking.ts`, `src/actions/shortcuts.ts`
- `src/components/Billing/ProductSearchBar.tsx`, `src/context/BillProvider.tsx`, `src/context/BillContext.tsx`, `src/components/Billing/BillButtons.tsx`, `src/components/Billing/PriceEditInput.tsx`
- `src/app/(protected)/admin/branches/` o rutas existentes de administración de users/products

**Trabajo:**

- Añadir administración de branches (crear, listar, editar/reactivar/desactivar) con autorización `ADMIN` del Business y restricción de tenant; no borrar branch referenciada.
- Asignar vendedor `USER` a una única branch del mismo Business. Bloquear reasignación insegura si hay sesión activa de sucursal, salvo que se cierre primero; nunca aplicar asignación por nombre o email de payload sin verificar.
- Añadir API de lectura/edición/reset de overrides. Edición hace upsert en `[branchId, productId]`; reset borra esa única fila; todas las operaciones confirman Product y Branch del mismo Business y flag activo.
- En búsquedas y listados POS retornar `effectiveSalePrice` o un DTO equivalente, con override cuando hay branch y fallback a `Product.salePrice`. Mantener productos e inventario globales. Los consumidores de stock general/admin y catálogo público no deben usar arbitrariamente precio de una branch.
- Cambios generales de precio/importación/edición masiva siguen actualizando el campo base sin modificar `BranchProductPrice`.
- Extender selector del POS para ADMIN (contexto branch válido del Business) y tomar branch asignado de `USER`; revalidar selector al servidor y reiniciar/revalidar el bill cuando cambie branch para evitar mezclar precios de dos contextos.
- Preservar ajustes de precio unitario efímeros existentes, pero el server de venta valida productos y construye `OrderItem.price` final desde las reglas acordadas; no aceptar un override persistente por un campo libre del cliente.

**Pruebas:** override ausente/presente, reset, cambio base no altera overrides, producto/branch tenant incorrecto, precio al consultar POS, actualización general/importación conserva overrides, cambio branch invalida estado/precio previo.

### Fase 4 — ventas, órdenes, historial e informes con scope server-side

**Archivos principales (auditados como puntos concretos de escritura/lectura):**

- `src/actions/sales/process.ts`
- `src/actions/unpaid-orders.ts`
- `src/actions/orders.ts`
- `src/actions/ledger/index.ts`
- `src/actions/sales/get-sales.ts`, `src/actions/sales/history.ts`
- `src/actions/sales/credit-note.ts` y resto de returns cuando el registro/historia orden depende del `Order`
- `src/actions/budget.ts`, `src/actions/public-orders.ts`, `src/actions/billing.ts`, `src/actions/seed-debts.ts` (clasificar antes de modificar)
- páginas/componentes de POS, órdenes, ledger, detalle, búsqueda, reportes, exports bajo `src/app/` y `src/components/`

**Trabajo:**

- Para venta branch-scoped, derivar branch de `USER` o selector de `ADMIN`; validar feature vigente, autorización, branch activo/Business, cliente/productos/sesión y tenant dentro de la transacción.
- Persistir `Order.branchId` y `sellerId` autenticado (si aprobado); dejar el texto `seller` por compatibilidad display. Guardar precio final unitario/subtotal en cada OrderItem. Incluir branch en movimientos contextuales solo si el modelo ya lo soporta/propuesta de schema aprobada; no crear inventario branch-level.
- En `processSaleAction`, validar la sesión activa por usuario, business y branch; no elegir una sesión por `userId` sin cotejar el branch. Conservar `bulkUpdateStock` global y transacción atómica para orden, items, caja, movimientos y stock.
- En órdenes unpaid/ledger y transición pendiente→confirmada, conservar branch original; usar precio snapshot ya persistido cuando corresponde; no consultar branch del usuario actual para reinterpretar una orden antigua o transferirla entre branches.
- Ajustar queries `getSalesAction`, `getSaleByIdAction`, reports y loaders: admin consulta Business completo y puede filtrar, USER siempre ve branch asignada. Un filtro opcional no sustituye al filtro obligatorio de actor. Legacy `branchId=NULL` sigue en vista consolidada, no en lista de branch filtrada.
- Filtrar retornos, notas de crédito, movimientos, deuda, exports y métricas a través de su `Order.branchId`; acceso a detalle por ID no puede omitir el scope.
- Mantener fiscalización por Business, sin agregar branch al snapshot/ARCA salvo metadatos de operación no fiscales requeridos.
- Resolver explícitamente rutas auxiliares: quote/budget no se transforma en venta, público no obtiene override de una branch privada, acciones internas/seed mantienen funcionalidad aprobada, y toda orden que impacta stock o caja tiene un branch válido cuando el flag está activo.

**Pruebas:** acción directa por rol; acceso cross-branch/cross-business; legacy null; orden admin consolidada/filtrada; precio snapshot; descuento global de stock exacto una vez; reintentos/ordenes confirmadas no duplican descuento; rutas auxiliares siguen el contrato clasificado; error revierte toda transacción.

### Fase 5 — caja por branch y apagado transaccional seguro

**Archivos principales:**

- `prisma/schema.prisma` (solo relations/índices branch aprobados)
- `src/actions/cashbox.ts`
- `src/context/CashboxContext.tsx`, `src/types/cashbox.ts`
- `src/app/(protected)/admin/cashboxes/` incluyendo detalle `[id]`
- `src/actions/superadmin.ts` y `FeaturesForm.tsx` para precondición/errores detallados de apagado
- Nuevo `src/lib/server/branch-context.ts` compartido con venta/acciones de caja

**Trabajo:**

- Permitir primera caja en cada branch aun con `hasMultiCashbox=false`; una caja adicional en la misma branch requiere flag. Conservar el conteo/regla legacy cuando branches está off.
- Al crear caja branch-scoped, validar actor/branch y marcar `CashBox.branchId`; asignación a vendedor no puede ser caja de otra branch. Implementar la política de caja predeterminada de cada sucursal sin exigir que exista una relación legacy de usuario que deje a vendedores sin branch.
- `openSession` valida simultáneamente flag activo, `User.branchId`, `CashBox.branchId`, Business, permisos y que no exista otra sesión incompatible. Inserta `CashboxSession.branchId` como snapshot consistente. `getActiveSession`, historial, cierre, Z-report y cash movements usan la misma relación/branch.
- Separar error feature-disabled, caja no asignada y sesión conflictiva. No usar error legacy que no identifique branch cuando la resolución por sucursal sea requisito.
- Implementar apagado `hasBranches` con una transacción serializable para aperturas/desactivación. Recomendación: lock explícito de fila Business (PostgreSQL, SQL parametrizado via `Prisma.sql`) que ambas rutas adquieran en el mismo orden; leer flag y contar sesiones de cajas/snapshots branch dentro del lock, realizar upsert solo tras verificar cero OPEN. Apertura adquiere el mismo lock, vuelve a leer flag y valida antes de crear. Diseñar para BusinessFeatures ausente también. No mantener lock mientras se interactúa con UI/usuario.
- En respuesta de apagado rechazado, devolver lista serializable mínima de sesiones abiertas y renderizarla en confirmación/toast/dialog del `FeaturesForm`; no cerrar sesiones ni cambiar flag parcial. Al cerrar última sesión se puede reintentar apagar.
- Sesiones abiertas legacy sin branch no bloquean apagado; no se filtran dentro de la cuenta de sesiones sucursal.

**Pruebas:** caja primera por sucursal con flag multibox off, caja adicional denegada/permitida, sesión de vendedor cruzada, caja y ventas por branch, Z-report separado, legacy sessions, apagar con y sin open branch sessions, preservation de datos, test concurrente PostgreSQL con dos transacciones y barreras para los dos órdenes de carrera.

### Fase 6 — navegación, permisos de UI, cache y regresión integrada

**Archivos/componentes a revisar además de las fases anteriores:**

- `src/app/(protected)/...` páginas de ventas, stock, usuarios, cajas, ledger, reportes y rutas de Super Admin
- `src/components/ui/NavBar.tsx`, menú/contextos que definen rutas de admin/seller, `src/hooks/useFeatures.ts`
- cache tags de `src/lib/cache-tags.ts` y revalidación en acciones de branch/precio/asignación/flag
- pantallas de detalle y edición de producto (`src/components/stock/product-form.tsx`, `stock-table.tsx`), facturación/impresión y cualquier export/print para snapshot de orden

**Trabajo:**

- Exponer configuración de branches y precios solo al `ADMIN`; no crear controles de administración para `USER`.
- Mostrar a seller la sucursal activa de forma no editable y el precio efectivo; el selector de admin indica branch y permite el consolidado en vistas que tengan sentido. Un estado de UI no modifica nunca el ámbito en las acciones.
- Invalidar datos de sesión/listas/precio/contexto al editar branch, asignar vendedor, guardar/resetear override o apagar/activar flag. Evitar sesión JWT persistida que habilite branch después de apagar; los Server Actions son autoridad y la UI debe refrescar su sesión/contexto cuando cambie configuración.
- Revisar impresión/historia para consumir `OrderItem.price`, no el precio actual del producto. UX separa historial branch-null de filtros por branch.
- Completar pruebas/regresión; construir/parar lint y typecheck según scripts existentes; no introducir dependencia nueva.

## Mapa breve de integración por flujo

| Flujo | Punto conocido en repo | Cambio principal |
|---|---|---|
| Flag | `superadmin.ts`; `superadmin/businesses/[id]/features/{page,FeaturesForm}` | Switch SUPER_ADMIN, default false, presets independientes, bloqueo de apagado con sesiones OPEN y lista accionable |
| Identidad/feature | `data/user.ts`, `auth.ts`, `types/next-auth.d.ts`, `lib/auth-gates.ts` | Tipos/fallbacks y resolución fresca server-side; proteger de JWT viejo |
| Asignación/gestión branch | nuevo action/helper y formulario admin por confirmar | Crear/gestionar branch, asignar USER exactamente a una branch, permisos tenant |
| Precio de catálogo POS | `actions/stock.ts`, `stock/products.ts`, `ProductSearchBar.tsx`, Bill context | Precio efectivo de branch, override/reset, base sin afectar overrides |
| Venta y stock | `sales/process.ts`, `unpaid-orders.ts`, `orders.ts`, `ledger/index.ts` | Guardar branch y snapshot; revalidar, conservar decremento Product.amount compartido |
| Historial/reportes | `sales/get-sales.ts`, `sales/history.ts`, vistas bajo `app/` | filtro obligatorio USER; admin total/branch; null legacy no asignado |
| Caja/sesión | `actions/cashbox.ts`, `CashboxContext`, cashbox pages | Caja/sesión independiente por sucursal, regla multibox per branch, guard concurrente |
| Rutas auxiliares | `budget.ts`, `public-orders.ts`, `billing.ts`, `seed-debts.ts`, catalog | Clasificar semántica; evitar entrada que evade scope o expone precio branch |

## Matriz de pruebas prevista

1. **Schema y defaults:** Prisma generate/validación; nombres/relaciones/unique; feature ausente/false; registros antiguos permanecen null; no cambios a Product.amount ni precios base.
2. **Flag/UI Super Admin:** usuarios/roles directos; no activación de preset; conservar flag al elegir preset; apagado muestra sesiones exactas; fallo no cambia flag/datos.
3. **Helpers/acciones de branch:** CRUD autorizado, tenant isolation, branch inactiva, USER asignado a una, actor sin asignación, inputs cross-branch y feature OFF.
4. **Precio:** fallback base, override, actualizar, borrar/reset, editar base sin override escrituras, importación/edición masiva preserva filas, snapshot de venta histórico, no exposición public catalog.
5. **Venta:** `processSaleAction` y todas las rutas de venta confirmadas fijan branch/seller desde actor, verifican caja/productos, transacción revertida íntegra y stock global decrementado una vez. Ejercitar precios personalizados existentes.
6. **Lectura:** test directo de queries de producto/ventas/cajas/órdenes/historial por `USER` y `ADMIN`, direct lookup por ID fuera de ámbito, datos branch-null y consolidado; incluir returns/movements/exports.
7. **Caja:** política de primer caja por branch vs adicionales, múltiples branches/cajas, una sesión por usuario si continúa siendo regla, otros usuarios, Z-report y legacy.
8. **Carreras PostgreSQL reales:** (a) apertura sucursal gana lock: apagado observa OPEN y no apaga; (b) apagado gana: abrir ve flag false y no crea sesión. Verificar sin doble commit estado inválido. Ejecutar en DB disposable PostgreSQL, no mocks ni sleep como sincronización.
9. **Regresión de legacy:** con flag false probar venta/caja/reportes en funcionamiento y comparar respuestas contra fixture previo; datos sin branch siguen operables legacy.
10. **QA final:** targeted Vitest, `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` cuando el entorno lo permita; validar db push en staging representativo y smoke tests manuales de seller/admin, precio override y apagado. No usar credenciales live de AFIP.

## Riesgos y mitigaciones

| Riesgo | Mitigación/condición de salida |
|---|---|
| `db push` afecta drift no relacionado porque compara todo el schema | Clon/staging equivalente, revisar cada cambio, backup restaurable, aprobación; parar ante cambios inesperados. Nunca migrate deploy/reset/data-loss flags. |
| Datos legacy `branchId=NULL` pueden quedar fuera de filtros o mal asignados | Sin backfill; ADMIN consolidado incluye legacy, filtros por branch los excluyen explícitamente y UI los identifica como no asignados; regresión con fixture. |
| Una acción acepta branchId del navegador o consulta por ID sin scope | Helper reutilizable y autorización dentro de cada action; tests directos de Server Actions cross-tenant/branch. |
| JWT conserva feature activo después del apagado | Verificación persistida en cada mutación y acciones de lectura sensible; refrescar la UX, no confiar en snapshot feature de `auth()`. |
| Race de `count OPEN` contra apertura de sesión | Lock/serialización común de `Business` en transacciones de apertura y apagado; integración concurrente en PostgreSQL. |
| `hasMultiCashbox` actual cuenta globalmente | Contar y autorizar cajas adicionales por branch cuando branches está on; conservar comportamiento legacy con flag off; prueba inicial en una branch y primera caja de otra. |
| Precio del cliente/UI no coincide con override vigente | Cálculo/verificación server-side por producto y branch en transacción; guardar precio cobrado en OrderItem; diferenciar override persistente de modificación temporal del bill. |
| Se confunde inventario por branch o se descuenta dos veces en órdenes diferidas | Mantener `Product.amount` global, no crear cantidades Branch; documentar y probar transiciones de estados/acciones con decrementos existentes. |
| Reasignación vendedor o cierre de feature invalida sesión activa | Bloquear asignación mientras sesión branch OPEN o cerrar manualmente primero; no automatizar cierre al apagar; errores accionables. |
| Se filtra dato legacy o de otra sucursal vía report, movimiento, detalle o devolución | Trazar lecturas derivadas por Order/CashboxSession y tests directos de detalle/export/returns, no solo el listado principal. |

## Gate de finalización

No cerrar implementación hasta que: criterios de aceptación 1–30 del SPEC estén cubiertos o una excepción tenga aprobación documentada; tests de concurrencia corran en PostgreSQL; los caminos de venta listados tengan decisión y prueba; schema/db push se hayan inspeccionado en clon representativo sin operaciones destructivas inesperadas; y se haya comprobado que apagar/reencender no pierde datos ni transforma los registros legacy.

## Nota de implementación — paso 3 (alcance parcial)

- Implementados en este paso: schema aditivo de `hasBranches`, `Branch`, `BranchProductPrice` y referencias opcionales; control independiente de Super Admin y persistencia del flag; filtro tenant/branch de lectura de ventas; y conteo/creación de la primera caja por sucursal.
- **Bloqueo deliberado de seguridad:** todavía no existe una coordinación PostgreSQL probada entre `openSession` y el apagado del flag. Por ello `openSession` rechaza temporalmente la operación si el flag vigente está activo, y `updateBusinessFeaturesAction` rechaza desactivarlo cuando ya estaba activo. No se usa `count()` como sustituto de atomicidad. El rechazo no cierra sesiones ni altera datos. Retirar este bloqueo requiere implementar el lock común y una prueba de carrera con barreras sobre PostgreSQL desechable aprobado.
- No implementados todavía: CRUD/asignación de sucursales, APIs de precio override, selector/POS, escrituras y snapshots de ventas por branch, scope de historial/detalles/returns/reportes/exportaciones fuera de `getSalesAction`, y ciclo branch-aware de caja/sesión/cierre/Z-report.
- El schema fue validado y el cliente Prisma generado localmente. No se ejecutó `db push`, migraciones ni comandos que conecten/apliquen cambios a una base de datos.

## Nota de QA — paso 5, iteración 1

- `src/__tests__/business-branches` (5 archivos/14 tests) y `processSaleAction.test.ts` (17 tests) pasan.
- Las regresiones en `ai/features/auth-scope-sales-history/get-sales-action.test.ts` y `ai/features/ventas-pagination/get-sales-pagination.test.ts` ejercitan un contrato anterior de paginación: esperan `findMany` con cursor Prisma, `take + 1`, orden por fecha solamente y ciertos filtros de documento en SQL. La implementación vigente usa ancla `findFirst` para cursores legacy, orden compuesto fecha/ID y escaneo por lotes para clasificación documental. El primer fixture no mockea `order.findFirst`. Los cambios de sucursales solo agregaron resolución/filtros de branch al inicio de la acción y no cambiaron ese algoritmo; no se alteraron los tests ni se relajó la consulta para satisfacer expectativas obsoletas.
- `cashboxSession.test.ts` conserva mocks incompletos: no implementa `cashboxSession.count` (usado por `openSession` antes de este cambio) ni `next/cache.revalidateTag` (ya invocado por los flujos de caja). Por ello devuelve el error genérico al fallar el mock antes de llegar a las comprobaciones de sesión y falla el cierre al revalidar. No se cambió el comportamiento productivo ni se añadieron fallbacks permisivos para ocultar el desfase.
- La apertura sigue rechazada cuando el flag vigente está activo y el apagado sigue bloqueado mientras no exista lock PostgreSQL compartido probado. La etiqueta de la UI ahora aclara que sucursales no habilita todavía el POS y que ambos bloqueos siguen activos; no sugiere que la operación esté completa.
- La suite completa no es una verificación disponible en el entorno actual: los tests de seguridad conectados a la DB local encuentran `BusinessFeatures.hasBranches` ausente (`P2022`). No se ejecutó `db push` ni migración; requiere sincronización autorizada de un entorno desechable/staging conforme al gate de DB. El lint global y TypeScript también conservan diagnósticos preexistentes globales (lint: 48 errores/21 warnings; TypeScript: diagnósticos en tests, sin errores de producción según la revisión de QA).
