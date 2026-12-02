# QA checklist — `partial-payment-afip-voucher` (Step 2 / G2)

**Specification:** `SPEC.md` (read in full; 117 lines).
**Scope:** Test-only. Do not edit application code, Prisma schema, AFIP configuration, or QR semantics in this QA step. The new regression suite must enter through `registerPayment`; direct calls to prepare/issue alone do not satisfy the automatic-path acceptance criteria.

## Automatic A/B/C handoff — regression test

File: `register-payment-transport.integration.test.ts`

- [ ] Start with a synthetic account-ledger request and the real `registerPayment` action.
- [ ] Observe a committed `CashMovement` and its payment-voucher reservation before the service reads that movement.
- [ ] Observe the movement re-read under the authenticated business, then invoice DTO preparation.
- [ ] Verify the exact opaque capability returned by successful prepare reaches issue unchanged in the same server invocation and is consumed once.
- [ ] Verify callback completion precedes one and only one `axios.post`.
- [ ] Inspect the JSON-serialized Axios body, not merely a prebuilt DTO or mocked prepare argument.
- [ ] For Factura A, B, and C independently, preserve the selected type and configured positive POS; keep `action: "createVoucher"`, nonempty `arca`, and a complete nonempty `billState`.
- [ ] `billState.products` contains exactly one `Pago parcial` row, quantity/amount `1`, zero discount, and request/line amounts equal the persisted whole-peso movement amount (not order total, previous payment, or remaining balance).
- [ ] Successful automatic preparation results in exactly one issue callback and POST; no browser action/round-trip serializes a prepared capability.
- [ ] An authorized response must carry valid identity and exact payment total before the voucher is persisted `AUTHORIZED`.
- [ ] Payment voucher issuance does not create a standard-sale QR grant, alter order invoice metadata, or update QR payload/policy semantics.

## Payment-first, failure, retry, and privacy conditions

- [ ] Invalid type/POS and invalid amounts are rejected before movement creation/AFIP dispatch according to the existing `registerPayment` contract.
- [ ] Missing/cross-tenant payment, AFIP ineligibility, missing recipient, malformed DTO, or preparation failure causes no POST; any already committed payment remains recorded and voucher status is `FAILED` with a safe user result.
- [ ] A duplicate idempotency submission does not create a second movement, attempt, or POST.
- [ ] Callback persistence failure is definite `FAILED` and produces zero POSTs.
- [ ] Once POST may have started, timeout/reset is `UNKNOWN` and reconciliation-required; automatic or blind retry creates no additional POST.
- [ ] An active attempt and an already-authorized voucher cannot issue again.
- [ ] Exact-total valid CAE/POS/number persists only to the same payment and is printable; mismatched/non-whole totals, invalid identity, or post-authorization persistence failure cannot become printable and remain fail-closed (`UNKNOWN` where dispatch may have occurred).
- [ ] Explicit retry is available only after a definite, revalidated failure; no retry is offered for `UNKNOWN`.
- [ ] Automated outcomes/log assertions exclude request/response bodies, QR URL/payload, CAE, CUIT/recipient identifiers, credentials/keys, full URLs, and raw exception text. Only fixed categories/statuses or approved safe codes may be exposed.

## Compatibility, isolation, and QR controls

- [ ] Existing ordinary full-sale A/B/C regression suites continue to pass, including the shared `createVoucher` contract and ordinary-sale QR grant/token handoff.
- [ ] Partial invoice amount/type/POS/recipient/CAE/number/QR inputs are payment-local across two movements for one order; `Order.CAE` and the full-sale invoice are unchanged.
- [ ] Partial QR data remains based solely on that payment's persisted authorized voucher/current authorized attempt. Printing is read-only and cannot issue/retry/reconcile or use order/client/browser QR authority.
- [ ] Missing or unencodable partial QR remains non-fatal to an otherwise authorized payment voucher.
- [ ] No QR field name/value, payload, URL, trust/grant policy, request-date source, rendering, or receipt layout is changed to fix transport.
- [ ] No live AFIP/ARCA request is made.

Existing focused coverage to retain alongside the new automatic-path regression:

- `ai/features/afip-partial-payment-voucher/payment-voucher.contract.test.ts` — service DTO, payment-local data, authorization safety, QR-source contract, and read-only printing.
- `ai/features/afip-partial-payment-voucher/payment-voucher.service.test.ts` — exact trusted AFIP total and mismatch/print/retry behavior.
- `ai/features/afip-partial-payment-voucher/payment-voucher-transport-boundary.test.ts` — callback/POST ordering and ambiguous transport behavior (its direct prepare/issue cases do not replace the new automatic test).
- `src/__tests__/unpaid-orders/register-payment.test.ts` — payment commit, input validation, selected A/B/C/POS, idempotency, and payment result preservation.
- `src/__tests__/actions/afip-prepared-voucher.test.ts` and `ai/features/afip-arca-qr-svg-display/issued-voucher-to-print.integration.test.ts` — shared prepared-voucher/full-sale and standard QR regression controls.

## G2 exit criteria

G2 passes only when the automatic A/B/C tests demonstrate every local boundary from payment commit through Axios JSON serialization; all focused existing tests and the application typecheck pass; failure/retry/privacy controls hold; and no implementation or QR semantics were changed in this QA step. A red test must report the **first** missing boundary in order, not infer a Cloud Function defect. If Axios receives the complete expected JSON locally, the root-cause claim must stop at that proven local boundary absent sanitized remote/deployment evidence.

## Historical expected-red evidence — 2026-12-01

This is the original QA expected-red run, retained as historical evidence. It predates the developer's PREPARING recipient-snapshot projection fix and is not the current result.

| Test/check | Result |
|---|---|
| `npm run test -- ai/features/partial-payment-afip-voucher/register-payment-transport.integration.test.ts --maxWorkers=1` | **RED expected — 1 file, 6 tests, 0 passed / 6 failed.** Each A/B/C automatic flow reports its first missing checkpoint as `invoice-prepared` / `issueCore DTO -> afip.prepare`. Observed path ends `payment-committed -> payment-reloaded -> voucher-reservation-read`; the reserved attempt does contain its recipient snapshot (`persisted=true`). No test reached capability issue, dispatch callback, or Axios POST. |
| Same focused run: preparation-failure case | Expected one credentials/preparation read, observed zero; the automatic path fails before preflight. Payment movement is nevertheless committed once and returned voucher state is `FAILED`. |
| Same focused run: dispatch-failure case | Expected one dispatch callback, observed zero because the earlier preparation boundary is missing; no POST is attempted. |
| Same focused run: ambiguous-POST case | Expected `UNKNOWN`/reconciliation-required, observed `FAILED` before dispatch; no ambiguous POST was reached. This is downstream evidence of the same first break, not a separate transport diagnosis. |
| `npm run test -- ai/features/afip-partial-payment-voucher/payment-voucher-transport-boundary.test.ts --maxWorkers=1` | **PASS — 1 file, 5/5 tests.** Its direct prepare/issue coverage is retained but does not cover the automatic action/service handoff. |
| `npm run test -- src/__tests__/unpaid-orders/register-payment.test.ts --maxWorkers=1` | **PASS — 1 file, 34/34 tests.** |
| `npm run test -- ai/features/afip-partial-payment-voucher/payment-voucher.contract.test.ts --maxWorkers=1` | **PASS — 1 file, 67/67 tests** on the isolated rerun. |
| `npm run test -- ai/features/afip-partial-payment-voucher/payment-voucher.service.test.ts --maxWorkers=1` | **PASS — 1 file, 6/6 tests.** |
| `npm run test -- ai/features/afip-partial-payment-voucher/payment-voucher.reconciliation.test.ts --maxWorkers=1` | **PASS — 1 file, 6/6 tests.** |
| `npm run test -- src/__tests__/actions/afip-prepared-voucher.test.ts --maxWorkers=1` | **PASS — 1 file, 3/3 tests.** |
| `npm run test -- ai/features/afip-arca-qr-svg-display/issued-voucher-to-print.integration.test.ts --maxWorkers=1` | **PASS — 1 file, 7/7 tests.** |
| `npx eslint "ai/features/partial-payment-afip-voucher/register-payment-transport.integration.test.ts"` | **PASS — no diagnostics.** |
| Focused TypeScript compiler API check with the new integration test plus `src/types/next-auth.d.ts` as roots and options read from `tsconfig.json` | **PASS — 0 diagnostics.** |
| `npx tsc --noEmit --pretty false` | **NOT PASS / timed out after 120s.** The emitted diagnostics were in existing test fixtures and Auth.js user typing (including duplicate `ImportMeta.glob` declarations in the adjacent feature directory); no diagnostic named the new integration test. The focused check above isolates the added test from those unrelated project-wide issues. |

**Historical status on 2026-12-01: NOT PASSED.** At that point the exact first local failure was before invoice preparation: after the action committed the movement, the service reloaded it and read the prepared-attempt reservation (which contained a recipient snapshot), but did not reach `afip.prepare`. Capability handoff, dispatch callback, and HTTP JSON serialization were then unproven for automatic registration. The expected-red run was the reason for implementation iteration 1; do not treat this as the current status. No live AFIP/ARCA request was made.

## Post-fix QA evidence — 2026-12-02

The reviewer-iteration-1 implementation change is limited to projecting the persisted recipient snapshot while an attempt is `PREPARING`. The unrelated amount persistence conversion was removed; QA did not change production code. On the first post-fix rerun, all A/B/C flows reached authorization and failed only at the voucher amount matcher: the harness exposes the persisted Prisma `Decimal` as string `"100"`, while the test required JavaScript number `100`. Prisma Decimal string representation is valid persistence/transport behavior; numerically both values represent the same whole-peso amount. This was an assertion-representation defect, not an application contract failure. The assertion was narrowly changed to check that `Number(voucher.amount)` equals both the persisted movement total and `PAYMENT_AMOUNT`, preserving the amount-source and exact-value guarantees while accepting Decimal's string representation.

| Test/check | Result |
|---|---|
| Initial post-fix reproduction: `npm run test -- ai/features/partial-payment-afip-voucher/register-payment-transport.integration.test.ts --maxWorkers=1` | **RED diagnostic — 1 file, 3 failed / 3 passed.** Factura A/B/C each reached `AUTHORIZED`; all three failed only at line 503 because actual Prisma Decimal amount was `"100"` and expected amount was numeric `100`. This was a representation-only mismatch. |
| Updated automatic integration: `npm run test -- ai/features/partial-payment-afip-voucher/register-payment-transport.integration.test.ts --maxWorkers=1` | **PASS — 1 file, 6/6 tests.** A/B/C complete commit → snapshot read → preparation → exact capability handoff → dispatch callback → serialized POST → authorized persistence; preparation failure, callback failure, and ambiguous POST controls pass. Voucher amount is numerically equal to the persisted movement and exactly 100. |
| Focused partial-payment, payment-QR, full-sale QR and prepared-voucher regressions: `npm run test -- ai/features/afip-partial-payment-voucher/payment-voucher.contract.test.ts ai/features/afip-partial-payment-voucher/payment-voucher.service.test.ts ai/features/afip-partial-payment-voucher/payment-voucher-transport-boundary.test.ts ai/features/afip-arca-qr-data/payment-voucher-qr.test.ts ai/features/afip-arca-qr-data/payment-voucher-print-qr.test.tsx ai/features/afip-arca-qr-data/payment-voucher-real-qr.integration.test.tsx ai/features/afip-arca-qr-data/payment-voucher-grant-isolation.integration.test.ts ai/features/afip-arca-qr-data/standard-print-qr.test.tsx ai/features/afip-arca-qr-data/qr-persisted-print.integration.test.tsx ai/features/afip-arca-qr-data/qr-payload.test.ts ai/features/afip-arca-qr-svg-display/issued-voucher-to-print.integration.test.ts ai/features/afip-arca-qr-svg-display/afip-voucher-qr-grant.test.ts src/__tests__/actions/afip-prepared-voucher.test.ts src/__tests__/unpaid-orders/register-payment.test.ts --maxWorkers=1` | **PASS — 14 files, 162/162 tests.** |
| `npx eslint "ai/features/partial-payment-afip-voucher/register-payment-transport.integration.test.ts"` | **PASS — no diagnostics.** |
| `npx tsc --noEmit --pretty false` | **FAIL — pre-existing project-wide test/type errors.** Diagnostics were in neighboring `afip-partial-payment-voucher` `ImportMeta.glob` declarations and unrelated existing tests under `src/__tests__`, `tests/actions`, and `tests/context`; none names the new automatic integration test or the touched production file. |

**Current QA status:** The prior automatic A/B/C handoff blocker is resolved and AC-01/02/03's local automatic-path evidence now passes; focused payment and QR controls also pass. The formal feature exit checklist remains **BLOCKED on project-wide TypeScript validation**, which currently fails on unrelated repository diagnostics (not on this test). **G2 status:** automatic-flow QA advances from the historical not-passed state to passed for the requested flow/tests, but the stricter checklist G2 exit is not fully green until typecheck is clean. **G4 status:** unchanged/not passed; it is the post-Step-5 full-suite + lint + typecheck gate, and the full suite/full lint were not run here while project typecheck fails. No live AFIP/ARCA request was made.
