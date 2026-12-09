# feat(superadmin): panel de salud fiscal

**Jira:** STOCKIA-14  
**Repo:** POS-Template  
**Base:** `feature/superadmin-saas-admin`  
**Head propuesto:** `feat/superadmin-fiscal-health-panel`  
**Dependencia:** POS-API PR `04-stockia-14-fiscal-health-api`

## Resumen

- Agrega la página `/superadmin/fiscal` y su entrada de navegación.
- Muestra estado por negocio, pendientes, última emisión y último error seguro.
- Filtra por búsqueda y estado, con paginación.
- Abre detalle paginado de emisiones y permite reconciliar con confirmación.
- Bloquea doble envío, refresca lista/detalle y enlaza a configuración ARCA.

## Fuera de alcance

- Cambios de backend: viven en el PR 04.
- Reconciliación de pagos/notas.
- Homologación ARCA.
- Cambios en FacturArAdmin.

## Cambios

| Archivo | Cambio |
|---|---|
| `src/actions/fiscal-health.ts` | Acciones server-side y contratos |
| `src/app/superadmin/fiscal/page.tsx` | Página con guard SUPER_ADMIN |
| `src/components/Superadmin/fiscal-health-manager.tsx` | Tabla, filtros, detalle y confirmación |
| `src/components/Superadmin/fiscal-health-badge.tsx` | Badges OK/Atención/Crítico/Sin datos |
| `src/components/Superadmin/superadmin-nav.tsx` | Entrada “Salud fiscal” |
| `src/__tests__/actions/fiscal-health.test.ts` | Contrato de acciones |
| `src/__tests__/components/fiscal-health-badge.test.tsx` | Render de 4 estados |
| `src/__tests__/components/fiscal-health-manager.test.tsx` | Render, error y paginación |

## Evidencia automatizada

- [ ] Suite frontend completa: `1358 passed`, `1 skipped`, `9 todo`.
- [ ] Focal fiscal: `12 passed`.
- [ ] `npx tsc --noEmit` limpio.
- [ ] ESLint sobre archivos del PR limpio.
- [ ] Test de paginación de detalle con llamada a página 2.
- [ ] Test de estados OK, Crítico y Sin datos.
- [ ] Test de banner de error y reintento.
- [ ] Test de auth y rutas de reconciliación.

Comando:

```powershell
npx vitest run src/__tests__/actions/fiscal-health.test.ts `
  src/__tests__/components/fiscal-health-badge.test.tsx `
  src/__tests__/components/fiscal-health-manager.test.tsx
npx tsc --noEmit
npx eslint src/actions/fiscal-health.ts src/components/Superadmin/fiscal-health-*.tsx
```

## QA manual

- [ ] Navegar desde el menú a “Salud fiscal”.
- [ ] Verificar que `SIN_DATOS` no se muestra como OK.
- [ ] Buscar negocio y filtrar por cada estado.
- [ ] Paginar la tabla y comprobar que el total no cambia.
- [ ] Abrir detalle y verificar última emisión, error y pendientes.
- [ ] Paginar emisiones del detalle.
- [ ] Reconciliar una emisión elegible, confirmar el diálogo y ver el refresco.
- [ ] Hacer doble clic en reconciliar y confirmar que sólo hay un request.
- [ ] Verificar estados de carga, vacío y error.
- [ ] Confirmar que no aparece certificado, clave, token ni snapshot.
- [ ] Verificar layout en desktop y mobile.
- [ ] Confirmar que un usuario no SUPER_ADMIN no accede a la página.

## Checklist del reviewer

- [ ] El cliente no calcula estados ni duplica reglas fiscales.
- [ ] Las acciones validan rol, IDs y filtros.
- [ ] La reconciliación envía `business_id` e `issuance_id` explícitos.
- [ ] El botón sólo se habilita con `reconcile_available`.
- [ ] La confirmación y el lock por ref impiden doble envío.
- [ ] Los tipos TypeScript coinciden con el contrato del PR 04.
- [ ] No se agregaron dependencias ni se tocó FacturArAdmin.
- [ ] La navegación existente no se rompe.

## Riesgos

- Depende del contrato y despliegue del PR 04.
- El detalle pagina de a 25; si el backend cambia el límite, ajustar.
- No hay prueba E2E contra API real; sólo integración de acciones y render.
- La aceptación visual final requiere revisión manual.

## Rollback

- Revertir este PR elimina la página y la entrada de navegación.
- No altera datos ni endpoints del backend.
- Revertir el PR 04 sólo después de este, para evitar panel sin contrato.
