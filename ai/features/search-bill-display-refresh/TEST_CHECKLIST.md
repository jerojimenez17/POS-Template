# Search-bill display refresh test checklist

## Automated focused coverage

Run:

```sh
npm run test -- ai/features/improve-search-bill-ui/FilterBillPanel.test.tsx ai/features/improve-search-bill-ui/SalesTable.test.tsx ai/features/search-bill-display-refresh/SaleAccordion.test.tsx src/__tests__/components/SalesTableGeneration.test.tsx
```

- [x] Seller and date controls retain their visible/programmatic labels and
  route updates through the existing context callbacks.
- [x] Document/payment toggles retain `aria-pressed`, selected state, keyboard
  operation, and their existing callbacks.
- [x] Seller/date focus indicators and active filter treatment use blue rather
  than emerald.
- [x] Results use a semantic table with `scope="col"` headers for the sale,
  payment method, seller, amount, and actions.
- [x] Loaded-sale total remains the sum of `totalWithDiscount` and uses
  `es-AR` number formatting.
- [x] Initial loading is announced before empty results; refresh loading keeps
  already rendered rows visible.
- [x] Empty results remain identifiable, and load-more retains its cursor
  request arguments, shows progress, and prevents duplicate requests.
- [x] Page-size options remain 10/20/50/100; changing page size recalculates
  the page count. Previous/next navigation continues to show the correct page
  and records.
- [x] A sale docket shows date, billing affordance, and formatted total, plus
  explicit visible payment-method and seller labels.
- [x] Detail navigation retains `/sales/{saleId}` and the existing billing
  affordance continues to open the billing dialog.
- [ ] A captured `orders-update` refresh supersedes a deferred filter refresh,
  clears current-results loading when the Pusher rows arrive, and prevents the
  stale filter response from replacing those rows.
- [ ] The sale delete action opens a descriptively named native dialog; Cancel
  is the safe initial action and the native modal does not rely on explicit
  `aria-modal` semantics.

The `react-datetime` mock in `FilterBillPanel.test.tsx` follows the component's
`inputProps` contract: it spreads those props onto the native input and invokes
`inputProps.onChange` on input change before forwarding the value to the
date-picker callback.

## Manual responsive and visual verification

Run the protected search-bill route with representative populated, empty,
initial-loading, refresh-loading, and load-more-loading states.

- [ ] Check 320px, 375px, 768px, 1024px, and 1440px viewport widths in light
  and dark themes. Confirm the document has no horizontal overflow.
- [ ] At 320px and 375px, confirm filters stack/wrap without clipping or
  overlap and every control remains operable without page-level horizontal
  scrolling.
- [ ] At 320px and 375px, scan each transaction for date/document-or-billing
  affordance/amount on the first scan line; payment method and seller labels
  are visible and their values are unambiguous. Confirm all actions are
  reachable and touch targets are at least 44 by 44 CSS pixels where feasible.
- [ ] At 768px and wider, confirm the ledger's columns align consistently,
  headings correspond to cells, and amount/actions are easy to scan.
- [ ] If horizontal table scrolling is retained, confirm it is contained to a
  keyboard-focusable, named results region with an accessible scroll hint.
- [ ] Confirm the summary label communicates that its total is for loaded
  sales, without changing its value or implying an all-results server total.
- [ ] Verify blue seller/date focus and selected-toggle treatments in both
  themes; selection remains distinguishable without color alone.
- [ ] Keyboard-check filters, page-size selection, pagination, row actions,
  print menu, billing dialog, and delete confirmation. Focus remains visible
  and controls have meaningful accessible names.
- [ ] Confirm loading and empty feedback are concise Spanish and exposed to
  assistive technology; the route Suspense fallback also announces loading.
- [ ] Check normal-text contrast (4.5:1), large-text and focus/control-boundary
  contrast (3:1), and reduced-motion behavior.

## Regression contracts

- [ ] Compare initial and filter-refresh arguments, serialized filters,
  business-scoped Pusher refreshes, cursor/load-more arguments, and stale
  response handling against existing behavior.
- [ ] Preserve the filter/Pusher request arguments while verifying that Pusher
  supersedes a pending filter request without leaving current-results loading
  stuck or allowing the stale completion to regress the rows.
- [ ] Confirm row order, loaded-sales total calculation, seller/date/document/
  payment filter callbacks, and page-size/pagination semantics are unchanged.
- [ ] Confirm detail destination, billing eligibility/invoice flow, print
  options (thermal/PDF), delete authorization/effect, and print-only output
  remain unchanged.
- [ ] Confirm the delete confirmation has an accessible name, a safe initial
  Cancel action, and native `showModal()` behavior without a false ARIA modal
  declaration.
- [ ] Review changes for presentation-only scope, backward-compatible shared
  primitive changes, and no new dependencies.
