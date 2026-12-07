# SPEC: Improve search bills UI/UX

## Goal

Improve the visual hierarchy, responsiveness, and accessibility of the protected
sales-search page (`/(protected)/searchBill`) while preserving its existing
filtering, billing, and result behavior.

This is a frontend-only presentation task. It must not change what qualifies as
a result, how filters are applied, what sales data is loaded, or what billing,
printing, deletion, and detail actions do.

## Current feature analysis

- `src/app/(protected)/searchBill/page.tsx` is a Server Component. It loads the
  authenticated session and print settings, then renders `FilterBillPanel` and
  `SalesTable` within a `Suspense` boundary.
- `src/components/Billing/FilterBillPanel.tsx` is a Client Component. It renders
  the seller selector, invoice/remito toggles, date pickers, and payment-method
  toggles. Seller options are loaded through the existing
  `getUniqueSellersAction`; filter values and updates come from
  `FiltersContext`.
- `src/components/Billing/SalesTable.tsx` is a Client Component. It loads and
  refreshes sales using the current serialized filter snapshot, displays the
  aggregate total and sales rows, and owns pagination, load-more, and print
  presentation.
- The result rows are rendered by `SaleAccordion`. Their document, detail,
  print, delete, and billing interactions are existing behavior and are outside
  this UI-only change.
- The current screen has a filter card and result card, but the filter groups
  have limited visual separation, the seller control has no visible field
  label, and the result area uses fixed/minimum widths that can force horizontal
  scrolling on narrow screens. The empty state is present; loading feedback for
  the initial/filter-refresh request is not visibly represented in `SalesTable`.

## Scope and constraints

### In scope

- `src/app/(protected)/searchBill/page.tsx`
- `src/components/Billing/FilterBillPanel.tsx`
- `src/components/Billing/SalesTable.tsx`
- Existing visual primitives may be reused without changing their behavior.

Polish the page heading/context, filter group hierarchy, field labels and
spacing, result summary, table headings/rows, loading/empty states, and
pagination controls. Keep the existing Spanish labels and Spanish/Argentine
number formatting unless a copy adjustment is necessary for clarity.

### Out of scope

- Any changes to actions, API behavior, query arguments, Pusher subscriptions,
  context state/reducer semantics, data models, or database.
- Changes to filter defaults, filter matching, date interpretation, seller
  restrictions, pagination rules, sale totals, or billing eligibility.
- Changes to sale-row action semantics or to the billing, print, delete, and
  detail flows.
- New dependencies, a new UI design system, URL-based filter persistence, or
  unrelated route changes.

Do not create a branch or synchronize with `main` as part of this architecture
deliverable. Before implementation, the owner requested an up-to-date `main`
pull followed by creation of the feature branch; perform that repository
operation in the implementation workspace, not by changing source in this
specification phase.

## UX and implementation requirements

1. Establish a clear page hierarchy with a descriptive heading, a visually
   distinct filter section, and a distinct results section.
2. Organize filters into clearly named groups for seller, document type, date
   range, and payment method. Keep the existing controls and filter-state
   handlers; this is a presentation reorganization only.
3. Give the seller selector a visible, programmatically associated label.
   Ensure both date controls have labels associated with the actual interactive
   input, not only a decorative wrapper.
4. Make toggle state perceivable without relying on color alone, provide clear
   keyboard focus, and ensure the active state is exposed to assistive
   technology using the existing button-based interaction.
5. Present results with readable column labels and row values. Preserve each
   current row's invoice, payment method, seller, total, detail, print, and
   delete content and actions.
6. Make the results area usable at small widths. The overall page must not
   overflow horizontally; if all result columns cannot fit, contain horizontal
   scrolling to the results region only, and keep the result labels usable
   while scrolling.
7. Preserve and clearly distinguish initial/filter-refresh loading, load-more
   loading, no-results, and populated-result states. Loading feedback must not
   imply a change in filter/query behavior; error behavior must not be changed
   by this visual work.
8. Keep light and dark themes legible, with visible focus indicators and
   adequate contrast for text, controls, selected states, and borders.
9. Preserve the existing `Suspense` fallback and print-only presentation.
   Decorative icons must not add redundant screen-reader announcements.

## Contracts to preserve

- Page remains a Server Component and the filter/results components remain
  Client Components where their existing hooks and interactions require it.
- `SearchBillPage` continues to provide the same session and print settings.
- `FilterBillPanel` uses the same `FiltersContext` values and callbacks and
  continues to load seller options through `getUniqueSellersAction`.
- `SalesTable` keeps the same `serializeSalesFilters` output and passes the
  same filters/cursor to `getSalesAction` for initial/filter refreshes, load
  more, and Pusher refreshes.
- The displayed aggregate remains the current sum of loaded sales'
  `totalWithDiscount`, with the existing `es-AR` currency formatting.
- Existing page-size options, page navigation, cursor/load-more behavior, and
  print behavior remain unchanged.

## Acceptance criteria

1. On `/searchBill`, the page has one visible primary heading, with the filter
   controls and sales results each introduced by a clear section heading.
2. At viewport widths of 320px, 375px, 768px, and 1440px, the page itself has no
   horizontal overflow. At widths where result columns do not fit, horizontal
   scrolling is contained within the results region and does not widen the
   document viewport.
3. The seller selector and both date controls have visible labels, and each
   label programmatically names its corresponding interactive control.
4. Every document/payment toggle can be operated with a keyboard; focus is
   visibly indicated; and its selected/unselected state is available to
   assistive technology independently of color.
5. The filter groups, result headings, controls, and empty/loading messages
   remain readable in both light and dark themes without text or controls
   overlapping at the viewports in criterion 2.
6. While the existing initial/filter-refresh request is pending, the results
   section communicates that results are loading. Once complete, it shows the
   existing empty message for zero rows or the current result rows for
   non-empty data. Loading feedback does not replace or suppress current
   results unless the existing implementation already does so.
7. Changing each seller, document-type, date, and payment-method control still
   invokes its existing context callback, and the resulting calls to
   `getSalesAction` retain the existing serialized filter values and cursor
   behavior.
8. For the same fixture/result set, the displayed total equals the existing
   sum of `totalWithDiscount` and uses the existing `es-AR` formatting;
   filtering, page-size selection, pagination, and load-more return the same
   results as before.
9. Sale detail navigation, invoice/billing affordance, printing, deletion, and
   print-only output remain available and behave exactly as before.
10. The implementation changes only the in-scope frontend presentation files
    (and, only if required to meet these criteria, narrowly scoped existing UI
    primitives); it introduces no server/data/business behavior changes and no
    new dependency.

## Verification guidance

- Review the diff to confirm there are no edits to actions, context semantics,
  models, or database code.
- Run lint and TypeScript checks, and run any existing relevant UI checks if
  available.
- Manually inspect the route at 320px, 375px, 768px, and 1440px in light and
  dark themes. Verify keyboard-only operation, focus visibility, labels,
  loading/empty/populated states, and result-region scrolling.
- Compare filter interactions, totals, paging/load-more, row actions, and
  print output against the current behavior.

### Test-framework note

Repository guidance supplied for this task says no test framework is currently
configured, so the acceptance criteria are written to be verifiable with
manual checks and the existing lint/typecheck gates; do not add a test
dependency solely for this visual refresh. During source inspection, however,
the checked-out repository's `package.json` exposes Vitest and Playwright test
scripts and test dependencies, and Vitest config files are present. The
implementation/QA agent should verify which test setup is currently usable
before deciding whether focused component coverage is practical.

## Gate G1 — Architecture approved

G1 is satisfied when this specification bounds the work to the search-bill
frontend, defines measurable responsive/accessibility criteria, and explicitly
preserves filtering, billing, and result semantics without requesting source
implementation in this phase.
