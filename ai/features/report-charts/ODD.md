# Report charts

## Request and outcome

> OK implementa este plan

Implement the approved report-chart plan on branch `feature/report-charts`: add a daily payment-method donut, monthly daily sales/returns chart, and annual monthly sales/returns chart, using Recharts while retaining accessible tabular alternatives.

> Agreguemos tambien en report una diferenciacion entre Facturas A,B o C y remitos. Sobre todo marcando la diferencia entre factura y remito. ya que una factura (de cualquier tipo) es una venta que abona impuestos y un remito no. muestras graficos de estos datos

> Sin CAE debe ser remito.

## Scope and decisions

- Keep the protected report page and current KPI, payment, stock, authentication, and branch-scope behavior.
- Build daily payment visualization from the existing `paymentMethods` aggregate.
- Add serialized sales/return time-series points to the existing report response for monthly and yearly ranges. Keep filtering by authenticated business, selected branch, and current return eligibility rules.
- Use Recharts and isolate chart rendering in a focused client component. Keep semantic data tables available as chart alternatives.
- No schema changes, migrations, or unrelated report redesign.
- New branch: `feature/report-charts`, created from `feature/improve-search-bill-ui`.
- Add a per-period breakdown of sales amounts and order counts by Factura A, Factura B, Factura C, Remito, and Sin clasificar. No valid CAE means Remito for this report, even when a stale scalar bill type says Factura; use fiscal metadata to recover invoice subtype only when CAE is valid.
- Present invoices (A/B/C) as fiscal documents and Remitos separately as non-fiscal documents. This chart classifies order totals; it does not calculate tax due/paid.

## Acceptance criteria

1. Daily reports show payment-method composition, with the existing method/amount table retained.
2. Monthly reports show one point per calendar day with sales and returns; annual reports show one point per calendar month with sales and returns. Periods without transactions include zero-value buckets.
3. Time-series queries/results remain scoped to the authenticated business and branch and preserve existing return status rules.
4. Charts fit their card/container, work in the existing light/dark themes, identify series with more than color alone, and have descriptive text plus semantic tabular alternatives.
5. Focused tests cover date bucketing, empty periods, authentication, and branch filters. Relevant lint/type/build checks are run and recorded.
6. Each daily, monthly, and yearly report shows the selected period's paid sales amount and order count by document class, distinguishing fiscal invoices (A/B/C) from non-fiscal Remitos and retaining an accessible data table.
7. Orders without a valid CAE are classified as Remito, matching the current receipt presentation. With a valid CAE, missing or contradictory invoice subtype metadata remains Sin clasificar. Existing business and branch filters still apply.

## Tasks

- [x] T1 — Add Recharts and reusable, responsive accessible report chart components. (AC1, AC4)
- [x] T2 — Extend report aggregation with daily/monthly sales and return buckets without changing existing totals or tenant/branch restrictions. (AC2, AC3)
- [x] T3 — Integrate charts into the daily, monthly, and annual report views while retaining current tables and summaries. (AC1, AC4)
- [x] T4 — Add/update focused tests and run relevant verification. (AC2, AC3, AC5)
- [x] T5 — Aggregate period sales by fiscal document class using the existing classifier and scoped orders. (AC6, AC7)
- [x] T6 — Render the per-period document-type comparison chart and accessible table; add focused action and UI tests. (AC6, AC7)
- [x] T7 — Run focused verification and record results for the document-type enhancement. (AC6, AC7)
- [x] T8 — Align report classification with the explicit no-CAE-is-Remito rule without changing the shared fiscal subtype classifier. (AC6, AC7)
- [x] T9 — Add regression coverage for stale Factura B metadata without CAE and verify the report chart data. (AC6, AC7)

## Log

- 2026-12-09: Confirmed the report page renders three `PeriodicReport` sections. Existing report data exposes payment-method totals but no time series. Existing tests cover report authentication, branch scoping, and return status. Working tree was clean before creating the feature branch.
- 2026-12-09: Created `feature/report-charts` from `feature/improve-search-bill-ui`.
- 2026-12-09: Added Recharts, accessible chart components, payment/time-series aggregation, and report integration. Initial focused chart and report tests passed; the final expanded test and verification runs are in progress.
- 2026-12-09: `pnpm add` downloaded and linked Recharts and updated `package.json`/`pnpm-lock.yaml`, then exited non-zero because pnpm blocked lifecycle scripts for existing dependencies under its build approval policy. No dependency scripts were approved. `npm install --package-lock-only --ignore-scripts` successfully synchronized `package-lock.json`.
- 2026-12-09: Production build passed (`npm run build`), including Prisma generation, Next.js compilation, TypeScript validation, and static page generation.
- 2026-12-09: Focused chart and report tests passed (12 tests across 3 files); final `npx tsc --noEmit`, targeted ESLint, and `git diff --check` passed. Full `npm run lint` remains blocked by unrelated existing lint errors across the repository; the modified files were not among those reported.
- 2026-12-09: Full `npm run test` completed with 3,474 passed, 319 failed, 2 skipped, and 10 todo tests across 434 files. Failures shown in the report are outside the report-chart feature (including unrelated billing, sales, and nested `.opencode/node_modules` tests); the focused report/chart tests pass.
- 2026-12-09: Approved scope extension: add amount/count breakdowns by invoice subtype and Remito for each report period. The existing strict classifier yields UNKNOWN for ambiguous/insufficient metadata, which will remain a separate category. No universally available per-order tax-paid amount is used; the visualization will distinguish fiscal/non-fiscal document totals, not claim to calculate tax.
- 2026-12-09: Added document-class totals and the fiscal-invoice versus non-fiscal-Remito chart with a detailed accessible table. Focused tests passed (14 tests across 3 files); final TypeScript check and targeted ESLint passed. `npm run build` was attempted but Prisma generation returned `EPERM` while renaming the Windows query-engine DLL; an active `npm run dev` / `next dev` process is using this repository, so it was left running.
- 2026-12-09: User explicitly authorized committing and pushing this feature branch.
- 2026-12-10: User clarified that any order without a CAE must be reported as a Remito. The report will apply this rule before the existing strict subtype classifier; the shared classifier remains unchanged for other consumers.
- 2026-12-10: Added the report-specific CAE-first rule and regression coverage. All 14 focused tests, `npx tsc --noEmit`, targeted ESLint, and `git diff --check` passed.
