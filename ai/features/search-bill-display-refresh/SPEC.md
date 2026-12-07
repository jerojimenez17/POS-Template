# SPEC: Search-bill page visual redesign

## Goal and authorization

Redesign the complete protected sales-search page as a modern, simple,
technology-forward POS interface. The redesign includes the route-level page
shell, filters, sales summary, populated and empty results, loading feedback,
sale rows and their action presentation, and pagination. Replace the emerald
accents in `FilterBillPanel.tsx` with blue.

This is a **frontend-only** change. Preserve all existing data, query, filter,
pagination, business, billing, detail, delete, and printing contracts. This
document is the only file changed in this architecture/specification phase; do
not edit source or test files yet.

## Full page/component-tree analysis

### Route shell

`src/app/(protected)/searchBill/page.tsx` is a Server Component. It authenticates
the session, gets business print settings, then renders the route heading,
`FilterBillPanel`, and `SalesTable` within `Suspense`; its fallback uses the
shared `ui/Spinner.tsx`. This gives the page enough room for a route-level
visual refresh without changing authentication or data ownership.

### Filters

`FilterBillPanel.tsx` is a Client Component. It reads current filters and
callbacks from `FiltersContext`, fetches seller options through
`getUniqueSellersAction`, and renders:

- Seller selection through the local `Billing/Select.tsx`.
- Invoice/remito and payment controls through `Billing/FilterSwitch.tsx`.
- Start/end dates through `react-datetime` and `CalendarIcon.tsx`.

The seller/date focus-within styles are emerald. `FilterSwitch` also uses
emerald in its selected and focus styles. A consistent blue treatment therefore
requires reviewing both the panel and its toggle primitive; keep the existing
filter labels, accessibility state, action handlers, and values.

### Results, sales and state

`SalesTable.tsx` is a Client Component and owns presentation state for
`getSalesAction` requests, filter snapshots, Pusher refreshes, loaded sales,
cursor/load-more, page size/navigation, loading feedback, total, and
`PrintableTable`.

The current result headings and `SaleAccordion.tsx` rows use separate CSS grids
with repeated eight-column definitions rather than semantic table markup. Each
sale is a rounded, shadowed, minimum-width card, so narrow viewports scroll
horizontally. The row contains date, invoice number or “Facturar,” payment
method, seller, total, detail link, print menu, and delete control.

`SaleAccordion` also owns the existing `BillingModal` and delete-confirmation
`Modal`. `PrintOptionsPopover` supplies thermal/PDF options. These controls may
receive a coherent visual treatment as part of this page, but their behavior
must remain unchanged.

### Nested primitives and shared boundaries

- Results pagination uses the shared Radix-based `ui/select.tsx` and
  `ui/button.tsx`.
- The row billing flow uses `BillingModal.tsx`, `ui/dialog.tsx`, the local
  `Billing/Select.tsx`, `ui/input.tsx`, and `ui/button.tsx`.
- The row print menu uses `PrintOptionsPopover.tsx` and
  `ui/dropdown-menu.tsx`.
- Delete confirmation uses the shared `Modal.tsx` and `DeleteButton.tsx`.
  Both are used outside this route; any shared-primitive styling change must be
  additive/backward-compatible and must not restyle other callers unintentionally.
- `PrintableTable.tsx` is mounted for print-only output. Its print document and
  print behavior are not part of this screen redesign.

### Existing feature and test contracts

`ai/features/improve-search-bill-ui/SPEC.md` and its `FilterBillPanel.test.tsx`
and `SalesTable.test.tsx` cover labels, accessible filter states and callbacks,
loading/empty state, cursor behavior, and page navigation. The separate
`ai/features/ventas-pagination/` artifacts cover query/pagination behavior.
This redesign is not authorization to revise any of those behaviors.

## Scope and constraints

### In scope for implementation

- Route-level page heading, supporting text, content width, spacing, surfaces,
  overall hierarchy, and the existing Suspense fallback presentation in
  `searchBill/page.tsx`.
- Filter group layout, seller/date control appearance, toggle selected/focus
  appearance, light/dark styling, and blue accents in `FilterBillPanel.tsx` and
  (if needed) `FilterSwitch.tsx`.
- Results heading/summary total, semantic desktop result structure, mobile
  sale presentation, row hierarchy, details and action affordances in
  `SalesTable.tsx` and `SaleAccordion.tsx`.
- Initial/refresh loading, empty state, load-more feedback, page-size selector,
  page summary, and pagination controls.
- The route's existing Suspense loading fallback, with accessible status
  feedback and motion that respects reduced-motion preferences.
- The appearance of the billing dialog, delete confirmation, and print-options
  menu when opened from this page, but only to align presentation and
  accessibility with the redesign.
- Narrow, route-scoped presentation adjustments to existing UI primitives when
  necessary. Keep all other uses backward-compatible.
- Focused UI tests may be extended in a later implementation phase. No tests
  are edited in this phase.

### Explicitly out of scope

- Any change to server actions, request arguments/order, filter serialization,
  `FiltersContext` state/reducer/callback semantics, Pusher events, data models,
  database queries/schema, authentication, or print settings.
- Changes to filter defaults/matching, seller restrictions, date/time
  interpretation, returned sales, `totalWithDiscount` aggregation, cursor,
  client-side page-size options, page navigation, request generations, or
  loading/error semantics.
- Changes to billing eligibility, invoice/AFIP generation, payment/document
  values, delete authorization or effects, detail destination, thermal/PDF
  printing behavior, or printed output.
- Redesign of site-wide navigation, unrelated routes, unrelated shared
  primitive callers, or the print-only `PrintableTable` presentation.
- New dependencies, a new design system, or changes outside the page's
  frontend-presentation boundary.
- Any source or test edit during this architecture phase.

## Visual direction: precision register

The page should feel like a digital register used during a busy shift: cool,
precise, calm, and quick to scan. Blue marks focus and selected controls; the
rest of the interface is neutral and disciplined. The signature is a clear
transaction ledger with a mobile docket adaptation—not gradients, glass
effects, or a stack of generic SaaS cards.

### Compact palette

| Token | Hex | Role |
|---|---|---|
| Frost canvas | `#F7F9FC` | Quiet route background |
| Paper surface | `#FFFFFF` | Filter and results surfaces |
| Register ink | `#142438` | Primary text and important values |
| Signal slate | `#526579` | Secondary labels and metadata |
| Fine rule | `#D9E2EA` | Structural dividers and table rules |
| Register blue | `#1D4ED8` | Requested focus, selected, and primary-action accent |

Use the existing system sans stack (Arial/Helvetica); do not add a font
dependency. Use tabular numerals for money and values compared vertically.
Reserve monospace for invoice identifiers only where it improves recognition.
Keep destructive actions semantically distinct, without turning red into a
second general accent. In dark mode, retain the same token roles with
contrast-tested dark surface/text variants and a clearly visible blue focus
indicator.

### Composition and responsive hierarchy

- Keep all content left-aligned to a shared page edge; right-align monetary
  values. Avoid centered operational data.
- The route heading is a straightforward title and one brief explanation, not a
  promotional hero.
- Filters form one organized working area. At wide widths, group the seller,
  document type, date range, and payment method without making each control a
  decorative card. On narrow screens, stack groups with clear headings and
  comfortable touch targets.
- The results heading and aggregate total share one summary bar. Label the
  aggregate in a way that does not imply it sums unloaded server results; its
  value remains the current loaded-sales sum.
- On wide screens, use a semantic ledger table: pair date and document as the
  transaction identity, align totals, and group detail/print/delete under
  “Acciones.”
- On narrow screens, adapt each record into a labeled transaction docket. Keep
  date/document and amount in the first scan line, payment and seller visibly
  labeled, and all actions reachable. Use explicit labels/relationships, not
  generated CSS content as the only source of meaning.
- Prefer one coherent responsive structure. If separate desktop/mobile
  presentations are needed, ensure the inactive version is both visually and
  accessibly hidden and does not create duplicate focusable actions or dialogs.
  If horizontal table scrolling is unavoidable, contain it to the result region,
  make that region keyboard-scrollable, and expose an accessible scroll hint.
- Use restrained row separators and small changes in weight/spacing to encode
  hierarchy. Avoid a shadow on every sale, oversized total tiles, gratuitous
  iconography, animation, and all-caps micro-labels.

### Wireframes

#### Wide page (1440px)

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Buscar ventas                                                            │
│ Consultá comprobantes, medios de pago y totales de ventas.               │
├──────────────────────────────────────────────────────────────────────────┤
│ Filtros de ventas                                                        │
│ Vendedor             Tipo de comprobante  Rango de fechas  Medios de pago│
│ [Todos             ▾] [Facturas] [Remitos] [Desde] [Hasta] [Efectivo] … │
├──────────────────────────────────────────────────────────────────────────┤
│ Resultados de ventas                              Total cargado          │
│                                                   $ 123.456,78           │
│ Venta                         Medio de pago  Vendedor  Importe  Acciones │
│ 07 dic 2026                   Efectivo       Martina   $24.900  Det Imp ×│
│ Factura 0004-00001238                                                   │
│ 06 dic 2026                   Transferencia  Julián    $8.500   Det Imp ×│
│ Facturar                                                                  │
├──────────────────────────────────────────────────────────────────────────┤
│ Filas por página [10 ▾]                         Página 1 de 4  [‹] [›]   │
└──────────────────────────────────────────────────────────────────────────┘
```

#### Narrow page (320px)

```text
┌──────────────────────────────┐
│ Buscar ventas                │
│ Consultá comprobantes y      │
│ totales de ventas.           │
├──────────────────────────────┤
│ Filtros de ventas            │
│ Vendedor                     │
│ [Todos                  ▾]   │
│ Tipo de comprobante          │
│ [Facturas] [Remitos]         │
│ Rango de fechas              │
│ [Desde]       [Hasta]        │
│ Medios de pago               │
│ [Efectivo] [Débito]          │
│ [Un pago]   [Ahora 3]        │
│ [Ahora 6]   [Cuenta DNI]     │
│ [Transferencia]              │
├──────────────────────────────┤
│ Resultados de ventas         │
│ Total cargado  $123.456,78   │
│                              │
│ 07 dic 2026   $24.900,00     │
│ Factura 0004-00001238        │
│ Medio de pago: Efectivo      │
│ Vendedor: Martina            │
│ [Detalle] [Imprimir] [Borrar]│
│ ──────────────────────────── │
│ 06 dic 2026    $8.500,00     │
│ [Facturar]                   │
│ Medio de pago: Transferencia │
│ Vendedor: Julián             │
│ [Detalle] [Imprimir] [Borrar]│
├──────────────────────────────┤
│ Filas [10 ▾]  Página 1 de 4  │
│                    [‹] [›]   │
└──────────────────────────────┘
```

### Critique and refinement

A generic “modern tech” treatment—dark navy canvas, neon blue glow, gradients,
glass cards, mono labels everywhere, or glowing statistics—would be a familiar
template rather than a choice grounded in a point-of-sale task. Simply replacing
green with blue would also leave the current dense grids, repeated borders, and
unclear action hierarchy untouched.

Refine toward a quiet precision register: use blue only where it communicates
focus, selection, or the primary next action; keep the page bright and
structured; let ledger alignment and clear type carry the visual identity; and
adapt to labeled dockets on phones instead of shrinking the desktop table.
Remove embellishment before adding another accent. This maintains a modern
technology-forward feel without making long, operational sessions visually
noisy.

## UX and accessibility requirements

1. Replace emerald focus accents in `FilterBillPanel` with the register-blue
   treatment. Keep any selected/focus treatment in `FilterSwitch` visually
   consistent with that blue while preserving `aria-pressed` and the existing
   non-color selected indicator.
2. Keep filter headings and visible/programmatic labels for seller, date,
   document type, and payment method. Labels must identify the actual
   interactive inputs.
3. Use semantic table structure for the wide ledger (`table`, `thead`, `tbody`,
   column headers with `scope`) where appropriate. In a mobile list/docket,
   explicitly associate each visible label with its value. Do not rely on
   column position or generated pseudo-content alone.
4. Ensure page-level content does not overflow horizontally. If any table
   needs horizontal scrolling, keep scrolling inside a keyboard-focusable,
   accessibly named results region with an announced/visible scroll hint and
   preserve header/data relationships.
5. Ensure row actions are distinguishable and named for assistive technology.
   Icon-only detail, print, and delete controls must have meaningful accessible
   names. Keep sufficient touch targets on narrow screens.
6. Preserve clear focus indicators and light/dark theme readability. Meet WCAG
   contrast ratios of at least 4.5:1 for normal text, 3:1 for large text and
   non-text focus/control boundaries. Do not rely on color alone to convey
   filter selection or action meaning.
7. Respect reduced-motion preferences; no nonessential motion is required for
   this redesign. Decorative icons must not add redundant announcements.
8. Initial loading, refresh loading, load-more loading, empty, and populated
   states need clear, concise Spanish copy and must remain identifiable to
   assistive technology. Do not add a “clear filters” action unless it is
   connected to an existing supported behavior.
9. Billing and delete dialogs and the print-options menu must remain usable by
   keyboard, retain existing labels/flows, and receive visible focus treatment
   consistent with the new page style.

## Behavior and data contracts to preserve

- The route remains protected and continues to pass the same authenticated
  session and print settings.
- `FilterBillPanel` continues to use the same context values/callbacks and
  `getUniqueSellersAction`; no filter state/default/value semantics change.
- `SalesTable` continues to serialize filters through
  `serializeSalesFilters` and sends the same filter/cursor arguments to
  `getSalesAction` for initial/filter refreshes and load-more requests.
- Pusher continues to refresh sales under the same business scope and current
  filter snapshot.
- The displayed aggregate remains the sum of loaded sales'
  `totalWithDiscount` and uses existing `es-AR` currency formatting. A clearer
  label may clarify that it reflects loaded results, but the calculation must
  not change.
- Page-size options remain 10/20/50/100. Page navigation, cursor/load-more,
  request-generation handling, row ordering, and loading/error behavior remain
  unchanged.
- Each sale continues to show date, document number or billing affordance,
  payment method, seller, total, detail navigation, print options, and delete
  action. Billing eligibility, invoice creation, deletion authorization/effect,
  detail destination, and print behavior stay identical.
- `PrintableTable` content, print-only styles, thermal receipts, and PDF output
  remain unchanged.

## Acceptance criteria

1. The route has one clear page title and a concise supporting description.
   Filters, results, total, loading/empty states, and pagination read as one
   coherent page rather than unrelated cards.
2. At 320px, 375px, 768px, 1024px, and 1440px widths, the document has no
   horizontal overflow. At 320px and 375px, filter controls wrap/stack without
   clipping, overlapping, or requiring horizontal page scrolling; every
   existing filter can still be reached and operated.
3. Seller/date focus indicators in the filter panel are blue, not emerald, in
   both themes. Filter toggles show selected state without relying on color and
   expose their existing pressed state to assistive technology.
4. At 320px and 375px, each visible sale can be scanned for date, document or
   billing affordance, and total without horizontal scrolling. Payment method
   and seller have explicit visible labels, and detail/print/delete actions
   remain reachable. Interactive targets are at least 44 by 44 CSS pixels where
   the platform permits.
5. At 768px and wider, populated rows have stable column alignment, readable
   headings, and clear document/amount/action hierarchy. A semantic table is
   used for tabular data; header-to-cell relationships remain programmatically
   available.
6. The aggregate total has clear visual prominence without implying a different
   data scope. For the same fixture, its numeric value equals the existing
   loaded-sales sum and retains existing `es-AR` currency formatting.
7. Existing seller, document, date, and payment controls retain their labels,
   keyboard operation, callbacks, selected state, and serialized filter values.
8. Initial loading, filter-refresh loading, load-more loading, no-results, and
   populated states are visually distinct and exposed accessibly. Refresh
   feedback does not hide rows that the current implementation keeps visible.
   The route's existing Suspense fallback also communicates loading accessibly;
   its visual treatment changes without changing the route's loading boundary.
9. For the same filter snapshot and responses, initial/filter requests,
   Pusher refreshes, cursor/load-more, page-size selection, page navigation,
   stale-response handling, and total calculation are unchanged.
10. Detail, billing, invoice creation, print menu, delete confirmation, delete
    authorization/effect, thermal/PDF print behavior, and print-only output
    remain available and behave exactly as before.
11. In light and dark themes at the viewport widths in criterion 2, normal text
    contrast is at least 4.5:1; large text and non-text focus/control boundaries
    are at least 3:1. Keyboard focus is clearly visible on filters, pagination,
    sale actions, and opened menus/dialogs.
12. The future implementation changes only route-scoped presentation and
    backward-compatible visual primitives as needed. It changes no business,
    query, context, data, print, or database contract, adds no dependency, and
    leaves unrelated primitive callers unchanged. This specification phase
    changes no source or test file.

## Verification guidance for implementation

- Run the existing focused tests in
  `ai/features/improve-search-bill-ui/` and add only targeted presentation
  assertions if needed; retain all existing behavior checks.
- Inspect the whole route at 320px, 375px, 768px, 1024px, and 1440px in light
  and dark themes. Check filters, sale hierarchy, all empty/loading/populated
  states, pagination, open print menu, billing dialog, and delete confirmation.
- Verify keyboard-only operation, focus visibility, labels and value
  relationships, accessible action names, contrast, and the 44px narrow-screen
  target goal.
- Compare filter serialization, request/cursor arguments, Pusher behavior,
  totals, page controls, row actions, billing/deletion outcomes, and printed
  output with the current behavior.
- Review the eventual diff for route-scoped presentation only, backward
  compatibility of shared UI primitives, and no new dependency.
