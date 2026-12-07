# QA checklist — Improve search bills UI/UX

## Focused automated coverage

- [x] Seller selector and both date inputs have visible, programmatically associated labels.
- [x] Document and payment buttons expose active state through `aria-pressed`.
- [x] Every document/payment toggle remains keyboard-operable and calls its existing filter callback.
- [x] Seller and date changes still call their existing context callbacks.
- [x] Results have a clear section heading and readable date, document, payment, seller, and total labels.
- [x] Initial search and filter refresh visibly communicate loading; refresh feedback does not hide existing rows.
- [x] An empty response transitions to the existing no-results message.
- [x] Load-more continues to pass the same cursor and serialized filters.
- [ ] Page navigation updates the visible page summary and displayed rows without changing page-size behavior.

Run the focused checks:

```sh
npm run test -- ai/features/improve-search-bill-ui/FilterBillPanel.test.tsx ai/features/improve-search-bill-ui/SalesTable.test.tsx
```

## Manual acceptance checks

- [ ] The route has one visible primary heading, with distinct filter and results section headings.
- [ ] At 320px, 375px, 768px, and 1440px, the document viewport does not scroll horizontally; any required horizontal scrolling stays within the results region.
- [ ] Filter headings/groups, results, controls, and status messages remain legible without overlap in both light and dark themes.
- [ ] Keyboard focus is clearly visible on each toggle and control; selected states are perceivable independently of color.
- [ ] The seller/date labels name the actual interactive controls.
- [ ] Initial/filter-refresh, load-more, empty, and populated states are distinguishable; current rows remain visible during a refresh.
- [ ] Filter callbacks, serialized query values, totals/`es-AR` formatting, page-size selection, pagination, load-more, and Pusher refresh behavior match the existing behavior.
- [ ] Sale detail, invoice/billing affordance, print, delete, and print-only output remain unchanged.
- [ ] Diff contains only the scoped UI presentation changes and these feature QA artifacts; no action, data, context semantics, or dependency changes.
