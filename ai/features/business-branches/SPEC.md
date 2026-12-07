# Sucursales por Business — especificación técnica

> **Supersedida para implementación.** El alcance se amplió para incluir selector global de sucursal, filtro de reportes y stock configurable por producto. `ODD.md` es la fuente de verdad actual; esta especificación conserva el primer diseño para referencia histórica.

## Estado, alcance y decisiones confirmadas

- **Etapa:** G1 — arquitectura y criterios de aceptación. Este documento no autoriza todavía cambios de código, schema ni pruebas.
- **Objetivo:** incorporar sucursales aisladas operativamente dentro de un `Business`, con vendedores asignados a una sola sucursal, cajas por sucursal, precios de venta opcionalmente diferenciados y permisos de lectura/escritura por ámbito.
- **Habilitación:** `SUPER_ADMIN` administra `BusinessFeatures.hasBranches`. El valor nuevo tiene default `false`; ningún preset de plan lo activa o modifica implícitamente. Sin flag activo, el POS conserva el comportamiento legacy.
- **Inventario:** el stock sigue siendo uno por Business; se mantiene `Product.amount` y todas las ventas descuentan ese mismo valor.
- **Precios:** `Product.salePrice` sigue siendo el precio general. Una fila opcional por producto/sucursal lo reemplaza solo para esa sucursal. Cambiar el precio general no altera overrides. Borrar un override restablece la herencia del precio general. Cada `OrderItem.price` conserva el valor realmente cobrado.
- **Fiscalidad:** permanece a nivel de Business; no se crea configuración fiscal por sucursal.
- **Cajas:** las sesiones se identifican por sucursal cuando corresponda. Cada sucursal puede operar con su propia caja principal sin depender de `hasMultiCashbox`; dicho flag conserva su semántica para cajas adicionales dentro de una misma sucursal.
- **Datos previos:** no hay backfill ni asignación automática. Referencias nuevas son opcionales y los datos históricos quedan sin sucursal. Deshabilitar no borra sucursales, overrides, asignaciones ni historial.
- **Apagado seguro:** no se puede apagar `hasBranches` mientras haya sesiones `OPEN` en cajas de sucursales. Se rechaza la operación informando qué sesiones deben cerrarse; no se cierran automáticamente. Una vez cerradas, se puede apagar. Con el flag apagado se bloquean nuevas operaciones que seleccionen/usen sucursales; no se borran los datos.
- **Schema/DB:** cambio aditivo de `prisma/schema.prisma`; no crear archivos de migración ni ejecutar `prisma migrate deploy`. Se admite `npx prisma generate` y `npx prisma db push` durante implementación aprobada. `db push` sincroniza el schema completo actual, no solo este feature, puede aplicar drift ajeno y requiere revisión y prueba previa en una base representativa; no usar flags de pérdida de datos ni reset. No backfill.

## Hallazgos verificados en el repositorio

1. La aplicación está en Next.js `^16.2.7`, React 19 y Prisma `^6.19.2`; `prisma/schema.prisma` es PostgreSQL. `BusinessFeatures` existe y contiene flags con default false. En el schema actual faltan `hasBranches`, `Branch` y relaciones con sucursal.
2. La pantalla de administración de flags está en `src/app/superadmin/businesses/[id]/features/page.tsx` y `FeaturesForm.tsx`; la acción `updateBusinessFeaturesAction` en `src/actions/superadmin.ts` comprueba `SUPER_ADMIN` y hace upsert. Los presets se aplican al estado completo del formulario, por lo que habrá que excluir explícitamente el nuevo flag de sus presets. El fallback de flags de la página también enumera campos.
3. `src/data/user.ts:getUserById` incluye `business.features`; `auth.ts` vuelve a cargar usuario/features al emitir JWT y copia features a sesión. Ese snapshot sirve a la UI, pero las decisiones sensibles deben consultar el flag vigente en servidor, especialmente para que el apagado no dependa de un JWT obsoleto. `src/types/next-auth.d.ts` tipa explícitamente algunos flags.
4. El schema liga `User`, `Product`, `Order`, `CashBox` y `CashboxSession` a `businessId`. `Order.seller` es texto nullable, no una relación a usuario. `OrderItem.price` ya es snapshot de venta y `Product.amount` es el inventario compartido.
5. La venta POS principal vive en `src/actions/sales/process.ts`: crea la orden/items, descuenta inventario en lote y usa una sesión abierta del usuario. Hay caminos de órdenes/inventario adicionales en `src/actions/unpaid-orders.ts`, `src/actions/orders.ts`, `src/actions/ledger/index.ts`, `src/actions/budget.ts`, `src/actions/public-orders.ts`, `src/actions/seed-debts.ts` y `src/actions/billing.ts`. No todos son operaciones POS equivalentes; el inventario de estos caminos debe clasificarse y protegerse durante la implementación para no dejar una ruta que permita escribir o ver datos de sucursal sin contexto.
6. Consultas de productos/precios se distribuyen entre `src/actions/stock.ts` y sus módulos (`src/actions/stock/products.ts`, `bulk.ts`, `ranking.ts`), `src/actions/catalog.ts`, `src/actions/shortcuts.ts` y el consumidor POS `src/components/Billing/ProductSearchBar.tsx`. El flujo de venta también mantiene estado en `src/context/BillProvider.tsx` y `src/context/BillContext.tsx`. La acción de stock actual permite cambios de precio general y debe seguir sin alterar overrides.
7. Cajas/sesiones están en `src/actions/cashbox.ts` y el estado cliente en `src/context/CashboxContext.tsx`; el control actual de `hasMultiCashbox` limita a una caja/sesión por Business. Debe redefinirse para contar cajas adicionales en la misma sucursal cuando el flag de sucursales esté activo, sin prohibir la caja de una segunda sucursal. La lista/páginas admin están bajo `src/app/(protected)/admin/cashboxes/`.
8. La historia/lectura de ventas usa `src/actions/sales/get-sales.ts` y `src/actions/sales/history.ts`; informes y detalles deben respetar ámbito. Sesiones guardan sus órdenes y movimientos, y cierre genera Z-report en `src/actions/cashbox.ts`.
9. El repo tiene Vitest (`npm test`) y pruebas de acciones/componentes en `src/__tests__`; el workflow podrá agregar pruebas PostgreSQL de integración si se precisa validar concurrencia real. No se ejecutó ningún comando mutante ni se modificó schema/código/test durante esta etapa.

## Modelo de datos propuesto (aditivo)

Los nombres son una propuesta alineada con los modelos existentes; revisar nombres/campos exactos con el schema antes de implementarlos.

### `BusinessFeatures`

- `hasBranches Boolean @default(false)`.
- No incorporarlo a los presets ni hacer que selección de `Plan.ENTERPRISE` lo active. El valor puede establecerse únicamente desde el control de feature para `SUPER_ADMIN`.
- Reflejar el campo en el formulario, payload y upsert de Super Admin, valores fallback y tipos de sesión que enumeren explícitamente los flags.

### `Branch`

- `id String @id @default(cuid())`, `businessId String`, relación obligatoria a `Business`, `name String`, opcionalmente `isActive Boolean @default(true)`, `createdAt` y `updatedAt`.
- Relaciones hacia usuarios asignados, órdenes, cajas/sesiones y overrides.
- `@@unique([businessId, name])` (case-sensitive con el comportamiento actual de PostgreSQL; si el producto requiere nombres insensibles a mayúsculas, definir y probar normalización/índice específico antes de cerrar implementación). `@@index([businessId, isActive])` si se usa estado activo.
- No borrar físicamente una sucursal referenciada; preferir desactivación. La política exacta de desactivación debe impedir nuevas operaciones, pero preservar consulta de historia.

### Referencias opcionales por compatibilidad

- `User.branchId String?`: asignación de vendedor, relación opcional a `Branch`, índice por `branchId`. Para `USER` con feature activo, debe existir sucursal activa de su mismo Business para operaciones de sucursal. Admin conserva alcance multi-sucursal y no queda ligado por esta asignación. Usuarios existentes quedan `NULL`.
- `Order.branchId String?`: sucursal de la operación; índice compuesto `[businessId, branchId, date]` para lectura/reportes. Las órdenes históricas quedan `NULL`. Proponer `sellerId String?` y relación opcional a `User` (`sellerUser`) más índice `[businessId, sellerId, date]`: hoy `seller` es texto, por lo que este ID confiable permite auditar/asignar el actor sin quitar ni cambiar el campo legacy `seller`. Persistirlo derivado de la sesión autenticada, nunca del payload. En registros antiguos queda `NULL`.
- `CashBox.branchId String?`: sucursal propietaria de caja nueva; índice `[businessId, branchId]`. Las cajas existentes no se adjudican y quedan `NULL`.
- `CashboxSession.branchId String?`: snapshot de sucursal de la sesión, con índice `[businessId, branchId, status]`; sesión histórica sin branch permanece `NULL`. Para una nueva sesión de sucursal, debe coincidir con `CashBox.branchId` y el contexto de usuario/operación. La caja asociada será autoridad de consistencia adicional.
- Las referencias a `Branch` deben validar también `branch.businessId === actor.businessId` en servidor y en las relaciones de lectura. Si el diseño relacional elegido permite claves compuestas, preferir garantizar a nivel DB que `branchId` y `businessId` coinciden; si no, esa invariancia debe probarse para cada escritura.

### `BranchProductPrice`

- Tabla de overrides: `id String @id @default(cuid())`, `branchId String`, `productId String`, `salePrice Float` (mismo tipo/convención de `Product.salePrice` actual), timestamps y FKs.
- `@@unique([branchId, productId])`; índices de consulta por `branchId` y producto según acceso real. Si se conserva también `businessId`, su valor debe validarse contra ambos FKs; evitar una columna redundante sin garantía de consistencia.
- Eliminar la fila para restablecer el precio heredado. No copiar `Product.salePrice` a filas override durante un cambio de precio general.
- Precio efectivo: override de la pareja sucursal/producto si existe; en caso contrario, `Product.salePrice`. La escritura de orden recalcula/valida el precio en servidor y guarda el precio final de venta en `OrderItem.price` y `subTotal`; nunca confiar en precio o `branchId` suministrados por cliente. Revisar expresamente cómo convive con los ajustes de precio efímeros ya ofrecidos en el POS y preservar la semántica actual de edición individual sin convertirla accidentalmente en override permanente.

### Unicidad, integridad y borrado

- Unicidad mínima: `[businessId, name]` para Branch y `[branchId, productId]` para override.
- Rechazar combinación de sucursal, usuario, caja, producto, orden o cliente que pertenezca a otro Business. La autorización/filtrado tenant no puede depender solo de IDs no confiables.
- FKs para nuevos modelos y `onDelete` restrictivo/protector donde borrar destruiría historia; no propagar cascade desde Business a historial operativo existente salvo que reproduzca la política ya establecida del schema.
- No hay migración/backfill de filas históricas ni de usuarios/cajas existentes. Null significa “legacy/sin sucursal”, no “sucursal predeterminada”.

## Contratos de autorización y comportamiento

### Feature apagado (compatibilidad)

- Con `hasBranches=false` o sin `BusinessFeatures`, se mantiene el camino de Business actual, el inventario/precio general y las políticas actuales de caja.
- No se intenta completar referencias nulas en lectura ni se excluyen los registros históricos sin branch de listados legacy.
- Se rechazan nuevas mutaciones explícitamente branch-scoped y branch selectors/API que intenten operar con sucursal, salvo el guardado del propio flag por `SUPER_ADMIN`.

### Feature activo

- Resolver contexto en cada acción del servidor desde `auth()` y la base de datos. `businessId`, `role`, `userId` y `USER.branchId` provienen de identidad persistida; un valor de formulario solo puede ser selector de recurso que se vuelve a validar en el Business del actor.
- `ADMIN` puede consultar datos consolidados del Business y de cualquier sucursal propia; los filtros por sucursal son opcionales y no deben ocultar por defecto filas legacy `branchId=NULL` del resumen consolidado. Un reporte explícitamente filtrado a sucursal excluye datos sin sucursal y lo comunica como categoría legacy/no asignada si corresponde.
- `USER` ve y opera solo dentro de su sucursal asignada. Para acciones de listado/detalle/reporte, aplicar filtro en la consulta server-side; para cada mutación, comprobar sucursal/Business del recurso. Una sucursal enviada por el navegador no amplía alcance. `USER` sin asignación activa falla cerrado para nuevas operaciones branch-scoped; no se autoasigna.
- `SUPER_ADMIN` mantiene alcance plataforma y controla flags. Sus herramientas plataforma no se convierten en ventas de sucursal de tenant; si accede a vistas operativas del Business, aplicar explícitamente política de plataforma existente, nunca tratarlo como vendedor asignado.
- Acciones públicas de Next Server Actions son frontera de seguridad: autenticación, autorización, feature vigente, validación Zod y tenant/sucursal dentro de cada entrada pública; ocultar UI no es autorización.

### Ventas, órdenes y consultas

- La sucursal para una operación `USER` es la persistida en su usuario. Para acciones `ADMIN` que inicien operación, exigir selección de branch válida en el Business y sesión de caja de esa sucursal cuando la operación requiera caja; no inferir por un `seller` textual.
- Revalidar en la transacción de venta que feature sigue habilitado, sucursal activa/pertenece al Business, el actor está autorizado, la sesión `OPEN` pertenece a la misma sucursal, y productos pertenecen al mismo Business. Esto protege contra desconexión entre selector y escritura.
- Guardar `Order.branchId`, `sellerId` autenticado (si aprobado) y sesión/caja; no retroasignar ventas previas. `OrderItem.price` queda como snapshot. Todos los caminos que crean o confirman ventas con descuento de inventario conservan el decremento global de `Product.amount`; jamás introducir stock por sucursal.
- Las órdenes de cobro posterior/ledger y otras acciones deben persistir el branch de origen de la orden, y toda transición que provoque efectos de venta debe respetar ese branch original, sin permitir mover orden ni consumir stock de otro tenant. Preservar registros sin branch con su comportamiento legacy.
- Buscar productos conserva el catálogo/inventario Business global y proyecta al vendedor el precio efectivo de su branch. Búsquedas, páginas, ranking/shortcuts, precio actual y formularios de cobro no deben filtrar productos por branch. APIs de precio general siguen afectando solo `Product.salePrice`.
- Historia, ventas, vistas de detalle, returns/credit notes, ledger, métricas y exportaciones: admin consolidado o filtro opcional; seller solo sucursal. Una reversión afecta el stock global compartido, pero el retorno/orden conserva sucursal original.
- Fiscal snapshots, punto de venta ARCA, CUIT y credenciales continúan obteniéndose/configurándose por Business; no replicar por sucursal.

### Cajas/sesiones

- Cuando branches está habilitado, cada caja nueva pertenece a una sucursal. Se permite la primera caja de cada sucursal independientemente de `hasMultiCashbox`; las siguientes cajas de la misma sucursal requieren `hasMultiCashbox=true`.
- La semántica de sesión simultánea debe contar por caja/sucursal conforme al modelo operativo existente; abrir una sesión en otra sucursal no debe bloquearse solo por ser la segunda sesión global del Business. Impedir más de una sesión OPEN del mismo usuario si esa restricción actual se mantiene, y hacer explícita cualquier regla de concurrencia de cajas adicionales.
- El vendedor abre/usa caja de su sucursal asignada. Admin administra cajas y sesiones de todo el Business; apertura operativa admin requiere seleccionar sucursal. Validar asociación usuario/caja/sesión en el servidor, también al cerrar y crear movimientos.
- Z-report, ventas/movimientos de sesión y vista de caja se derivan de una sesión/sucursal; no mezclar saldos entre cajas. Las cajas/sesiones legacy sin sucursal quedan visibles al ámbito admin en el reporte legacy y no se reinterpretan como una branch.
- Para desactivar flag, bloquear toda sesión `OPEN` que tenga `Cashbox.branchId` (o `CashboxSession.branchId`) no nulo. El rechazo devuelve datos mínimos visibles (`sessionId`, caja, branch, usuario y hora de apertura), sin cerrar ninguna sesión.
- La precondición de apagar y creación de nuevas sesiones de sucursal deben ser serializables/atómicas bajo carreras. No alcanza con `count()` seguido de `upsert/create` sin coordinación: una sesión no puede abrir entre la comprobación de apagado y el cambio del flag. Definir un bloqueo/serialización transaccional compartido en ambas rutas, volver a comprobar el flag y las sesiones dentro de la transacción y mapear conflicto a respuesta recuperable.

## Interfaces y archivos previstos

La lista es un mapa de trabajo comprobado, no un límite: implementación debe buscar otros puntos de lectura/escritura del mismo dominio antes de tocar archivos.

- `prisma/schema.prisma` — modelos/relaciones/índices/flag aditivos; sin editar `prisma/migrations/`.
- `src/actions/superadmin.ts`, `src/app/superadmin/businesses/[id]/features/page.tsx`, `FeaturesForm.tsx`, `src/types/next-auth.d.ts`, `auth.ts` — flag y sesión/fallback compatibles, control exclusivo super admin, presets sin activación.
- `src/lib/server/branch-context.ts` (nuevo, server-only) o módulo equivalente — resolver actor/Business/feature/sucursal y helpers tipados para filtros/autorización; acción pública nunca importa una comprobación client-only.
- `src/actions/branches.ts` y esquema en `src/schemas/index.ts` (nuevos/extendidos) — CRUD de sucursales, asignación de USER y gestión de precio por sucursal, solo ADMIN del Business; una acción separada/flujo existente de Super Admin gestiona flag. Validar actor y tenant en todas las rutas.
- `src/actions/stock.ts`, `src/actions/stock/products.ts`, `bulk.ts`, `ranking.ts`, `shortcuts.ts`, `src/actions/catalog.ts` — selects de precio efectivo, APIs de precio, ediciones/importaciones generales intactas y tenant scoping; evitar modificar todo `salePrice` por branch.
- `src/actions/sales/process.ts`, `src/actions/unpaid-orders.ts`, `src/actions/orders.ts`, `src/actions/ledger/index.ts`, `src/actions/budget.ts`, `src/actions/public-orders.ts`, `src/actions/billing.ts`, `src/actions/seed-debts.ts` — clasificar qué rutas son ventas, cotizaciones o cargas internas; aplicar guard al crear/confirmar operación branch-scoped y no aceptar branch del cliente como autoridad. Revisar actualización, devolución y emisión posterior desde `src/actions/sales/credit-note.ts` y `src/actions/sales/history.ts`.
- `src/actions/cashbox.ts`, `src/context/CashboxContext.tsx`, `src/types/cashbox.ts`, páginas bajo `src/app/(protected)/admin/cashboxes/` — CRUD, filtros, asignación de caja, apertura/cierre, transacciones, sesiones abiertas y reportes sin restricciones de rama cruzada.
- `src/components/Billing/ProductSearchBar.tsx`, `src/context/BillProvider.tsx`, `src/context/BillContext.tsx`, componentes de edición de precio y páginas del POS — seleccionar/sincronizar branch de admin, mostrar precios locales y preservar snapshot real de venta. Revisar navegación para seller y cualquier branch selector sin confiar en estado cliente.
- Pantallas de administración de usuarios, órdenes, stock, ledger, ventas, reportes, devoluciones y exports aún no enumeradas arriba — aplicar el mismo ámbito desde las acciones/datos server-side; no resolver autorización solamente en componentes.
- Pruebas en `src/__tests__/actions/`, `src/__tests__/components/` y nueva integración PostgreSQL cuando se necesite validar carreras.

## Criterios de aceptación verificables

### Schema, flag y compatibilidad

1. `hasBranches` se genera como Boolean con default `false`; ausencia de fila `BusinessFeatures` equivale a feature apagado en servidor. Crear Business/BusinessFeatures o elegir cualquiera de los tres presets existentes no lo activa.
2. `Branch` pertenece a un solo Business y rechaza nombre duplicado según la unicidad aprobada; la API no permite leer/escribir branch de otro Business. `BranchProductPrice` rechaza duplicado de la misma pareja sucursal/producto.
3. `User.branchId`, `Order.branchId`, `CashBox.branchId` y `CashboxSession.branchId` son opcionales. `Order.seller` y el resto de contratos de campos actuales siguen compatibles; `sellerId` es opcional si se incorpora.
4. Con fixture previo sin sucursales, migración de schema/db push aprobada no cambia valores de stock/precios/órdenes/usuarios/cajas; todas las referencias nuevas siguen `NULL`, no se crean branches ni overrides y la lectura legacy sigue funcionando.
5. Apagar y volver a activar el flag conserva sucursales, precios, asignaciones y órdenes/sesiones históricas; no borra ni reasigna registros y no convierte referencias nulas en branch predeterminada.
6. Solo `SUPER_ADMIN` puede cambiar el flag; llamadas directas sin sesión o de `ADMIN`/`USER` son rechazadas, sin escritura. Cambios de presets nunca cambian el valor actual de `hasBranches`.

### Autorización y lectura

7. Con flag apagado, operaciones existentes mantienen alcance Business y reglas de caja legacy; una solicitud branch-scoped nueva devuelve rechazo explícito y no escribe datos.
8. Con flag activo, todas las acciones consultadas/mutantes usan actor y negocio de sesión/persistencia. Enviar `businessId`, branch de otro Business o branchId distinto al de un vendedor nunca produce lectura, escritura, precio, sesión, orden ni dato de retorno cross-tenant.
9. Un `USER` asignado a branch A puede listar/ver/operar solo datos de A. Consultar por ID orden, caja, sesión, retorno, usuario o producto asociado a B no filtra ni muta B; mandar branch B en payload se rechaza. Un `USER` no asignado/inactivo no puede iniciar operación branch-scoped.
10. Un `ADMIN` de Business puede obtener consolidado de A+B y legacy branch-null; filtro opcional A devuelve solo A y no autoriza otro Business. Datos legacy se identifican como sin sucursal, no se adjudican al branch seleccionado.
11. Las acciones directas de Server Action repiten validación, aun si se omiten páginas/selectores; inputs branchId de cliente se tratan únicamente como selectores y se comprueban contra el actor.

### Precios e inventario

12. Sin override, producto presenta `Product.salePrice` en cualquier sucursal; con override de A, A muestra override y B/base muestra precio general. Un producto y sus cantidades siguen siendo comunes a todo el Business.
13. Editar precio general actualiza solo `Product.salePrice`: no cambia ni borra override existente. La sucursal sin override ve inmediatamente el general nuevo; branch con override conserva el suyo.
14. Editar precio para sucursal crea/actualiza un solo override; restablecer elimina la fila y vuelve al general actual. Producto de otro Business, sucursal de otro Business o precio inválido se rechazan sin alterar datos.
15. Venta en A persiste en cada `OrderItem.price` el precio final usado en esa operación. Cambiar/eliminar después el precio general o override no cambia historial, subtotal ya persistido ni factura/impresión de esa venta.
16. Una venta/confirmación originada por A descuenta `Product.amount` global una sola vez; la misma unidad disponible en B baja al vender en A. No existen cantidades ni movimientos de stock separados por branch.
17. Ventas por caminos POS/ledger/unpaid-order alcanzados por la especificación no pueden saltarse autoridad de precio/branch o decremento global; cotizaciones, órdenes públicas y cargas internas conservan semántica previa o son explícitamente bloqueadas fuera de alcance sin producir una venta oculta.

### Asignación, ventas y cajas

18. Cada `USER` puede tener como máximo una asignación actual de sucursal de su Business; asignarlo a branch externo/inactivo o a dos branches se rechaza. Admin no requiere asignación exclusiva.
19. Orden nueva de vendedor lleva `branchId` asignado y, cuando se use, `sellerId` de sesión; no usa `seller` textual del cliente para autorizar o para determinar la rama. Orden anterior sigue con branch nulo.
20. Sesión/caja/order de una transacción comparten branch y Business; intento de cerrar/vender sobre sesión abierta de otra sucursal o asignación se rechaza atómicamente, sin movimiento, cargo, orden o stock parcial.
21. Con `hasBranches=true` y `hasMultiCashbox=false`, una caja principal puede existir en branch A y una en branch B; la segunda caja de A se rechaza, la segunda de B se rechaza, pero caja inicial de cualquier branch válida se permite. Con `hasMultiCashbox=true`, caja adicional dentro de una misma branch se permite sujeto a permisos y validación de tenant.
22. Abrir sesión de B no se rechaza por una sesión abierta de A solo por ser la segunda sesión del Business. La regla de una sesión por usuario se respeta y la lista de sesiones/estado de caja queda particionada por branch/actor.
23. Cierre Z-report, caja total y movimientos reflejan solo las órdenes/movimientos de su sesión/caja; consolidado ADMIN agrega sucursales sin mezclar cierre individual. Sesiones/cajas históricas con branch null permanecen legibles en el reporte legacy.

### Desactivación concurrente

24. Si una o más sesiones de cajas de sucursal están `OPEN`, intento autorizado de apagar el flag falla sin actualizar `hasBranches`, devuelve al menos branch/caja/usuario/id de cada sesión que requiere cierre y no cambia estado de caja/sesión.
25. Después de cerrar todas las sesiones OPEN de sucursal, apagar funciona y conserva todo el dato asociado. Un apagado con solo sesiones legacy branch-null no se bloquea por esos registros.
26. Prueba de concurrencia con barreras verifica que apertura de sesión y apagado no pueden ganar simultáneamente dejando `hasBranches=false` y sesión OPEN de sucursal: o se crea primero y el apagado se rechaza con detalle, o se apaga primero y apertura se rechaza sin sesión/caja parcial. No basta un test unitario con `count` mockeado para dar por probada atomicidad.
27. Con el flag apagado, crear/abrir sesión en branch o escribir venta con branch se rechaza; las entidades se mantienen intactas y el flujo legacy sin branch vuelve a estar disponible.

### Pruebas, rollout y calidad

28. Tests de acciones comprueban permisos, scope de Business/branch, null legacy, precios heredados/override y su snapshot, disponibilidad de inventario global, operaciones branch-null legacy y error de desactivación. Componentes verifican selector/precio/estados de error y que presets no alteran flag.
29. La prueba de concurrencia de apagado/apertura corre en PostgreSQL; los tests de unit/component usan Vitest y mocks sin conexión a ARCA/Firebase ni secretos.
30. Antes del rollout, el schema completo y estado de la DB se comparan en un clon/staging representativo. `db push` no se ejecuta sin inspeccionar drift y plan/cambios que aplicaría, backup/restore probado y aprobación operativa; no se usa migrate deploy, reset ni flags de data-loss.

## Exclusiones explícitas

- Inventario por sucursal, transferencias/ajustes entre branches, compras o proveedores separados, cliente/fiscalidad duplicados por sucursal.
- Backfill automático o UI de asignación retroactiva de órdenes/cajas/users legacy durante el despliegue.
- Cambiar esquema fiscal, credenciales o puntos de venta de ARCA por branch.
- Borrar sucursales/precios/asignaciones/historia al apagar el flag.
- Reemplazar la relación multi-tenant actual del POS o redefinir presets/precios/stock negativos por este feature.
