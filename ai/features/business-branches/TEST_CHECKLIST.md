# Business branches — QA checklist (G2)

> **Supersedido para implementación.** Esta checklist pertenece al alcance inicial. Usar `ODD.md` como fuente de criterios vigente; en particular, ahora hay que cubrir stock por producto/sucursal y el selector global de contexto.

## Unit/component tests added in this step

- [ ] `hasBranches` is exposed as a separate Super Admin feature control, defaults off when the initial feature value is false, and is not coupled to the plan presets.
- [ ] Applying BASIC, PRO, or ENTERPRISE preserves the current `hasBranches` value when saving the full feature payload.
- [ ] Updating `hasBranches` rejects unauthenticated callers and roles other than `SUPER_ADMIN`, without opening a write transaction.
- [ ] The feature upsert writes `hasBranches` in both the create and update branches.
- [ ] A seller's sales query is tenant-scoped and branch-scoped using the persisted assignment; a client-supplied different branch cannot widen scope.
- [ ] The ADMIN unfiltered sales summary remains tenant-scoped, includes the legacy `branchId = null` category, and an explicit branch filter is restricted to that branch.
- [ ] With `hasMultiCashbox = false`, the first cashbox in each branch is allowed independently; the count and create are scoped to the selected branch.
- [x] Existing global bulk-price action updates `Product.salePrice` without calling branch-override write/delete operations.

## Required acceptance coverage still pending implementation/API stabilization

The current branch feature has no agreed exported action signatures yet for branch CRUD, assignment, price overrides, opening a branch session, or disabling the flag. Tests for those paths must be added against the final public Server Action contracts instead of inventing a mock-only domain layer. In particular:

- [ ] Feature fallback: missing `BusinessFeatures` and an absent `hasBranches` value fail closed (`false`) on server-side reads and writes.
- [ ] Schema/legacy compatibility: the default is false; optional references remain null for pre-existing users, orders, cashboxes, and sessions; reads do not backfill or reinterpret null as a default branch.
- [ ] Branch/business isolation on create, lookup-by-ID, mutation, and direct Server Action calls; reject a branch, product, user, order, or cashbox belonging to another Business.
- [ ] Branch assignment: a USER has at most one active branch in its own Business; missing/inactive assignment fails closed; ADMIN retains consolidated access.
- [ ] Effective price: base price is inherited without an override; one branch override is isolated from other branches; reset deletes the override and resumes inheritance.
- [ ] Updating the global `Product.salePrice` changes only the base price and leaves all branch overrides untouched.
- [ ] Branch-aware order creation recalculates the authoritative price server-side and stores the final charged amount in `OrderItem.price` and `subTotal`; later base/override edits do not alter the order snapshot.
- [ ] POS/catalog results retain the Business-wide product catalog and inventory; sales decrement the one global `Product.amount` exactly once, not branch-specific stock.
- [ ] Seller product, order, return, cashbox, session, history, report, and export reads/details are always filtered server-side to the assigned branch; client selectors do not expand access.
- [ ] ADMIN consolidated results include all Business branches and legacy-null rows; explicit branch-filtered views do not mislabel legacy rows as belonging to the selected branch.
- [ ] Branch cashbox policy: first box per branch does not require `hasMultiCashbox`; another box in that same branch is rejected while the flag is false and allowed when true. Opening in another branch is not rejected merely because another branch has an OPEN session; preserve any one-open-session-per-user rule.
- [ ] Cashbox/session/sale/close/Z-report and movements stay branch-consistent; legacy null-branch cashboxes/sessions remain readable to ADMIN.
- [ ] Disabling branches with OPEN branch sessions fails with actionable session, cashbox, branch, user, and opened-at details; the flag/session/cashbox data remain unchanged. Once closed, disable succeeds without deleting or reassigning branches, overrides, users, or history. Legacy-null OPEN sessions do not block it.
- [ ] With the feature off, branch-scoped selection/mutation is explicitly rejected while the legacy Business-wide flow still works.
- [ ] Other order creation/confirmation routes (unpaid, ledger, returns, budgets, public orders, billing, seed-debts) are classified and tested for the agreed branch and global-stock semantics.

## PostgreSQL concurrency / integration and E2E gates

- [ ] PostgreSQL barrier-driven race: opening a branch session wins the shared coordination lock, then disabling observes it and rejects with details.
- [ ] PostgreSQL barrier-driven race: disabling wins the shared coordination lock, then opening re-reads the persisted flag and rejects without creating a session or partial cashbox state.
- [ ] Verify transaction rollback/preservation for branch mismatch on sale, close, or feature disable; no partial order, stock, cash, or session writes.
- [ ] Component/E2E coverage for branch selector changes, effective-price display, reset/error states, feature-disable session detail UI, and refreshed/stale feature snapshots.
- [ ] Exercise the relevant read-by-ID paths for history, returns/credit notes, ledger, metrics, reports, and exports; seller scope and ADMIN consolidation must both be verified.
- [ ] Validate Prisma defaults/uniqueness/FKs and the complete legacy fixture against an approved disposable/staging PostgreSQL clone before rollout. No `db push`, migration, or schema change is part of this QA step.

## Integration harness note

The repository has a PostgreSQL integration-test pattern in `src/__tests__/integration/return-order-lock.postgres.test.ts`. It requires an explicitly configured `TEST_DATABASE_URL` naming a disposable test/QA database and refuses to reuse `DATABASE_URL`. However, it is a return-lock fixture and the current branch schema/actions/coordination lock do not exist yet, so adapting it now would only test a hand-built imitation rather than the implementation's atomicity. No branch concurrency test or mocked atomicity claim is added in this step. Add the real race test after implementation defines the shared lock and branch schema; run only with an approved disposable PostgreSQL database.
