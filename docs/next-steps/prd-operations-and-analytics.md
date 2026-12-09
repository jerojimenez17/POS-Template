# PRD — Operación avanzada y analítica

## 1. Objetivo

Profundizar la operación del negocio y agregar reportes avanzados. Es un PRD de futuro, separado del core de planes/features para no mezclar dominios.

## 2. Alcance de operación

### Sucursales y depósitos

- sucursales;
- depósitos por sucursal;
- stock por ubicación;
- transferencias;
- ajustes y conteos.

### Compras y proveedores

- órdenes de compra;
- recepción;
- costos;
- proveedores con cuenta corriente;
- documentos de compra.

### Precios y promociones

- listas de precios;
- precios por lista;
- promociones;
- descuentos por volumen.

### Caja y cobros

- cierres por turno;
- conciliación bancaria;
- pagos con Mercado Pago QR/Point;
- devoluciones y notas de crédito asistidas.

## 3. Alcance de analítica

- margen bruto por producto/categoría;
- rotación de stock;
- ABC de productos y clientes;
- ventas por hora, vendedor y medio de pago;
- cuentas por cobrar y aging;
- proyección de caja;
- comparativas mes contra mes;
- reportes programados;
- exportación CSV/Excel/PDF.

## 4. Features y planes

Estas capacidades se controlan con:

- `hasMultipleBranches`;
- `hasAdvancedReports`;
- `hasPurchases`;
- `hasPromotions`;
- `hasBankReconciliation`;
- `hasScheduledReports`.

Los límites nuevos se definen en el catálogo de features:

- `maxBranches`;
- `maxWarehouses`;
- `maxSuppliers`;
- `maxMonthlyInvoices`;
- `maxStorageMb`.

## 5. API

### Operación

- `/api/v1/branches`
- `/api/v1/warehouses`
- `/api/v1/stock/transfers`
- `/api/v1/purchases`
- `/api/v1/suppliers/{id}/ledger`
- `/api/v1/price-lists`
- `/api/v1/promotions`
- `/api/v1/cash/reconciliations`

### Analítica

- `/api/v1/reports/margins`
- `/api/v1/reports/stock-turnover`
- `/api/v1/reports/abc`
- `/api/v1/reports/aging`
- `/api/v1/reports/cash-flow`
- `/api/v1/reports/scheduled`
- `/api/v1/reports/export`

## 6. UI

- Barra de sucursal activa.
- Transferencias de stock.
- Compras y recepción.
- Reportes con filtros, gráficos y exportación.
- Reportes programados.
- Dashboard por sucursal.

## 7. Criterios de aceptación

- El stock por sucursal no se mezcla.
- Una transferencia es atómica y auditable.
- Una compra actualiza stock y costos.
- Los reportes respetan tenant y sucursal.
- Los reportes avanzados solo se habilitan con `hasAdvancedReports`.
- La exportación no filtra datos de otro tenant.
- Los límites de sucursales/depósitos se aplican en backend.

## 8. Historias sugeridas

- Como administrador, quiero crear sucursales y depósitos.
- Como encargado, quiero transferir stock entre sucursales.
- Como comprador, quiero registrar una orden de compra y recepción.
- Como dueño, quiero ver margen y rotación por producto.
- Como dueño, quiero exportar reportes y programarlos.
- Como sistema, quiero limitar sucursales/almacenamiento por plan.

## 9. Fases

1. Sucursales/depósitos y stock por ubicación.
2. Compras y proveedores.
3. Listas de precios y promociones.
4. Reportes avanzados y exportaciones.
5. Reportes programados y conciliación bancaria.
