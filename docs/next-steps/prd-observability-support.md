# PRD — Observabilidad, soporte y salud de clientes

## 1. Objetivo

Dar al Superadmin una vista cómoda y accionable del estado de cada negocio: uso, pagos, errores, límites, ARCA, actividad y soporte. No debe ser una consola técnica críptica.

## 2. Alcance

- Dashboard de salud por negocio.
- Uso de plan y límites.
- Estado de pago.
- Estado ARCA.
- Último acceso y actividad.
- Errores recientes por tenant.
- Alertas de límites y vencimientos.
- Notas internas de soporte.
- Historial de acciones del Superadmin.
- Feature flags de soporte.
- Modo mantenimiento.
- Enlaces a logs/trazas con request ID.

## 3. UX

### Dashboard

Cards superiores:

- negocios activos;
- usuarios activos;
- suscripciones por vencer;
- negocios cerca del límite;
- errores fiscales;
- tickets/notas abiertas.

Tabla de negocios con columnas:

- negocio;
- plan;
- estado;
- pago;
- uso de usuarios/productos;
- ARCA;
- último acceso;
- salud (`OK`, `ATENCIÓN`, `CRÍTICO`).

### Detalle de negocio

Tabs:

1. Resumen.
2. Uso y límites.
3. Pagos.
4. ARCA.
5. Actividad/auditoría.
6. Soporte.

Indicadores visuales:

- barra de uso con umbral 80%/100%;
- badge de estado;
- timeline de eventos;
- alertas con acción.

## 4. Datos y API

- `GET /api/v1/admin/observability/overview`
- `GET /api/v1/admin/businesses/{id}/health`
- `GET /api/v1/admin/businesses/{id}/usage`
- `GET /api/v1/admin/businesses/{id}/activity`
- `GET /api/v1/admin/alerts`
- `PATCH /api/v1/admin/businesses/{id}/support-flags`
- `POST /api/v1/admin/businesses/{id}/notes`

Métricas mínimas:

- usuarios activos;
- productos;
- ventas del día/mes;
- uso de límites;
- errores por módulo;
- estado de suscripción;
- estado de certificado ARCA;
- último login;
- cantidad de sesiones activas.

## 5. Alertas

- Límite al 80%.
- Límite al 100%.
- Suscripción por vencer.
- Pago fallido.
- Certificado ARCA por vencer.
- ARCA con errores repetidos.
- Negocio sin actividad.
- Pico de errores 5xx.
- Intento de acceso cruzado.

Cada alerta debe tener:

- severidad;
- tenant;
- causa;
- primer/último evento;
- acción sugerida;
- estado (`abierta`, `reconocida`, `resuelta`).

## 6. Criterios de aceptación

- El dashboard carga en menos de 2 segundos con datos agregados.
- Se puede identificar un negocio en riesgo en una sola pantalla.
- Cada alerta enlaza al detalle del negocio.
- El uso de límites se actualiza con datos reales.
- Las notas de soporte quedan auditadas.
- Los feature flags de soporte se aplican sin deploy.
- No se exponen secretos ni datos de otros tenants.

## 7. Historias sugeridas

- Como Superadmin, quiero un dashboard con salud de todos los negocios.
- Como Superadmin, quiero ver qué negocios están cerca de un límite.
- Como Superadmin, quiero ver el estado de ARCA de un negocio.
- Como soporte, quiero agregar una nota interna a un negocio.
- Como soporte, quiero activar un flag temporal para un negocio.
- Como operador, quiero reconocer/resolver alertas.
- Como responsable, quiero un timeline de acciones del Superadmin.

## 8. Fases

1. Métricas agregadas y tabla de salud.
2. Detalle por negocio con tabs.
3. Alertas y notas de soporte.
4. Feature flags de soporte y modo mantenimiento.
5. Observabilidad técnica (logs/trazas/error tracking).
