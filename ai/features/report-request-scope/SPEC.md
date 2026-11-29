# Report Server Action request-scope fix

## Status and scope

- **Status:** architecture specification only. Do not implement application code or tests in this step.
- **Goal:** prevent `headers was called outside a request scope` when `/report` loads its daily, monthly, and yearly report data.
- **In scope:** the daily report action boundary, its client import, and preservation of current authentication, report query, and period behavior.
- **Out of scope:** changing report calculations or date filtering, Prisma schema/database changes, route protection/auth configuration, report UI redesign, or accepting a caller-provided session/business ID for authorization.

## Diagnosis

`src/components/PeriodicReport.tsx` is a Client Component and invokes `getDailyReportAction(startDate, endDate)` from an effect. It imports the action through `@/actions/sales`, whose barrel re-exports `src/actions/sales/history.ts`.

`history.ts` is a mixed module: it contains the synchronous `mapOrderToBillState` mapper, `getSaleByIdAction`, the report implementation, and compatibility exports. Unlike neighboring action modules such as `get-sales.ts` and `get-sale-history.ts`, it has no module-level `"use server"` directive. As a result, the Client Component import does not establish an explicit Next.js Server Action boundary for the report function. Its call to Auth.js `auth()` can then reach Next's request-bound `headers()` without a request scope. The page's successful `auth()` call does not confer request context on a separately imported client-callable function.

Adding a module-level directive to `history.ts` is not appropriate: it would convert a mixed module containing synchronous `mapOrderToBillState` into a Server Action module and violate the module's existing synchronous/helper compatibility. Removing `auth()` or passing the page's `session` into the action would also be incorrect: the action must authorize itself for each public invocation, and client-provided data is not a trusted authorization source.

## Architectural decision

Move the implementation of `getDailyReportAction` into a dedicated `src/actions/sales/get-daily-report.ts` module with module-level `"use server"` as its first statement. The action continues to call `auth()` inside its own server invocation, derive `businessId` only from `session.user.businessId`, and retain the existing query/calculation/return behavior.

Update `PeriodicReport.tsx` to import the action directly from `@/actions/sales/get-daily-report`. Keep its existing period/date logic and its `session` prop for Pusher channel subscription only. Do not pass that session (or a business ID) to the action.

Keep `history.ts` without a module-level `"use server"` directive. Re-export the dedicated action there to preserve existing imports, including `src/__tests__/actions/sales-history-report-returns.test.ts`, and retain the existing sales barrel export through `src/actions/sales/index.ts`. The dedicated module is the implementation source; do not duplicate action logic.

## Requirements and contracts

### Server Action boundary and authorization

1. `src/actions/sales/get-daily-report.ts` starts with module-level `"use server"` and exports `getDailyReportAction` as an async Server Action.
2. Preserve the public argument contract `(startDate: Date, endDate?: Date)` and the serializable result contract. No session, user ID, or business ID is accepted as an action argument.
3. Each invocation calls `auth()` inside the Server Action. Derive tenant scope only from `session?.user?.businessId`.
4. When no session/business ID exists, return the existing `{ error: "No autorizado" }` result and do not issue any order, return, or stock-movement query.
5. Continue to constrain all three Prisma queries to the authenticated `businessId`. Do not weaken authorization or rely on protected-page/middleware checks as a replacement for action-level authentication.

### Report behavior and page integration

6. Preserve current date normalization: the start is beginning-of-day for `startDate`; the end is end-of-day for `endDate` or `startDate` when omitted.
7. Preserve current order paid-status filter, return-kind/status rules, stock-movement query, totals, payment-method aggregation, stock activity, successful payload fields, and sanitized database failure behavior.
8. `PeriodicReport` continues to request the selected date range through the action. Its existing period semantics remain: daily passes one selected date, monthly passes `startOfMonth`/`endOfMonth`, and yearly passes `startOfYear`/`endOfYear`.
9. `/report` continues to render all three report instances (`daily`, `monthly`, `yearly`) under their existing Suspense boundaries. Keep the page's `auth()` call and pass the session to each report for its existing business-scoped Pusher subscription; that session is not an authorization input to the action.
10. Keep `mapOrderToBillState` synchronous and behaviorally unchanged. Do not add a module-level server directive to `history.ts`.

## Concrete file/interface recommendations

### Required implementation changes

- `src/actions/sales/get-daily-report.ts` — new dedicated module; owns the existing report implementation, `auth()` lookup, business-scoped Prisma calls, and unchanged report result contract.
- `src/actions/sales/history.ts` — remove the `getDailyReportAction` implementation and re-export it from `./get-daily-report`; retain `mapOrderToBillState`, `getSaleByIdAction`, and all unrelated exports unchanged.
- `src/components/PeriodicReport.tsx` — import `getDailyReportAction` directly from `@/actions/sales/get-daily-report`; leave the three period/date calculations and session-dependent Pusher behavior intact.
- `src/actions/sales/index.ts` — verify the legacy `@/actions/sales` named export continues to resolve through the existing history export (add an explicit re-export only if required by the framework/bundler).

### Existing consumers/tests to preserve or update

- `src/__tests__/actions/sales-history-report-returns.test.ts` currently imports from `@/actions/sales/history`; keep that path resolving through the compatibility re-export, or change the test import to the dedicated module while retaining an explicit compatibility assertion.
- Search for other `getDailyReportAction` imports before implementation. Client Components must use the dedicated path; server-only compatibility consumers may retain old imports.
- No database model, migration, dependency, Auth.js configuration, protected route, `ReportPage` session prop, or UI redesign is required.

### Stable action interface

```ts
export const getDailyReportAction = async (
  startDate: Date,
  endDate?: Date,
) => {
  // Existing result shape and report semantics are preserved.
};
```

Unauthenticated result remains `{ error: "No autorizado" }`. An authorized success remains `{ success: true, data: { totalSales, totalDiscounts, totalReturns, netTotal, orderCount, returnCount, paymentMethods, stockMovementCount, stockActivity: { outs, ins } } }`. Database errors retain the current sanitized failure result from `fail("Error al generar el reporte")`.

## Acceptance criteria

- **AC-01 — Explicit boundary:** `get-daily-report.ts` exists, begins with one module-level `"use server"` directive, and exports `getDailyReportAction`; the implementation calls `auth()` only inside that action.
- **AC-02 — Client import boundary:** `PeriodicReport.tsx` imports the report action from `@/actions/sales/get-daily-report`, not from the mixed `@/actions/sales` barrel or `history.ts`; the client component does not import `auth` or Prisma.
- **AC-03 — Request-scope reproduction/prevention:** in a running Next.js app, opening `/report` while authenticated causes the daily, monthly, and yearly data requests to complete without `headers was called outside a request scope` (including the reported `auth()` call site). Calling the Client Component action through the actual Server Action boundary must exercise request-scoped Auth.js access rather than direct client-side module execution.
- **AC-04 — All report periods load:** an authenticated `/report` render starts one request for each `daily`, `monthly`, and `yearly` report; the corresponding selected-date windows are preserved and each renders its successful report data, including when one or more ranges have no records.
- **AC-05 — Server-derived tenant authorization:** authenticated report queries use only the `businessId` from the action's own `auth()` session. No action parameter or session prop can change the tenant filter.
- **AC-06 — Unauthorized behavior remains safe:** with no session or no session business ID, direct action invocation returns `{ error: "No autorizado" }` and makes zero order, sale-return, and stock-movement Prisma calls. `/report` continues to use existing protected-route/page behavior; the UI session prop does not grant report access.
- **AC-07 — Query and output compatibility:** date boundaries, query filters, return eligibility, totals, payment methods, stock activity, success payload fields, and sanitized database-error result match existing behavior.
- **AC-08 — Compatibility:** `mapOrderToBillState` remains synchronous and unchanged; legacy imports of `getDailyReportAction` from `@/actions/sales/history` and `@/actions/sales` still resolve, unless all legacy consumers are deliberately migrated while preserving the named public export.
- **AC-09 — Regression checks:** the existing report return-treatment/auth tests pass; focused tests additionally prove authorized tenant scoping, zero queries for unauthorized calls, both omitted and explicit end-date boundaries, and daily/monthly/yearly caller ranges.
- **AC-10 — Build/runtime quality:** TypeScript, ESLint, and production build pass. Manual or browser integration verification of authenticated `/report` confirms all three periods load with no request-scope error; unauthenticated action calls remain unauthorized and issue no tenant queries.

## Test strategy for implementation phase (not part of this architecture-only task)

1. Extend or split `sales-history-report-returns.test.ts` to import the dedicated action and verify current return/calculation behavior, authenticated business scoping, unauthorized zero-query behavior, and start/end date normalization.
2. Add a focused boundary/caller test confirming the report component imports/calls the dedicated Server Action and still invokes it for daily, monthly, and yearly periods with matching date windows.
3. Run the relevant Vitest tests, `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
4. Verify in a running app with a valid authenticated session that visiting `/report` loads all three periods without the request-scope exception. Verify direct unauthenticated action invocation returns the existing authorization result without database queries.
