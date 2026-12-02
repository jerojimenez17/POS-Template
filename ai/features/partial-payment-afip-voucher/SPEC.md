# Restore AFIP invoice issuance for account-ledger partial payments

## Status and scope

- **Status:** Focused investigation and implementation specification only. No application code, tests, database schema, or AFIP configuration is changed by this document.
- **Symptom:** In `src/app/(protected)/account-ledger/[id]/`, submitting a partial payment persists the payment, but its separate A/B/C invoice is not created. The AFIP voucher Cloud Function is reported to appear to receive no payload/input. The ordinary full-sale flow at `src/app/(protected)/newBill/page.tsx` currently issues successfully after QR SVG work.
- **Goal:** Trace the partial-payment request from account-ledger form through payment commit, voucher orchestration, prepared invoice, dispatch callback, and HTTP request serialization; identify the first boundary where valid invoice data is absent or altered, then restore that handoff without changing the existing AFIP invoice or QR contract.
- **Scope:** Only the partial-payment A/B/C voucher issue path and its regressions. Use the working full-sale path as a comparison/control. Preserve the existing separation of a committed payment from its subsequent invoice outcome.
- **No presumption:** The Cloud Function is not assumed to be defective. Its source is not present in the inspected repository. An empty-looking remote log is not sufficient evidence that the caller sent an empty body.

## Root-cause findings and evidence at specification time

### Proven local flow

1. `src/app/(protected)/account-ledger/[id]/AddPaymentForm.tsx` calls `registerPayment` with the order ID, idempotency key, amount, payment method, selected A/B/C type, business proposal, and selected POS. The server action strictly validates the fields and independently checks the authenticated tenant's POS configuration.
2. `src/actions/unpaid-orders.ts::registerPayment` commits the `CashMovement`, payment-voucher reservation/attempt, and order/client accounting in a database transaction. **Only after that transaction commits** does the A/B/C path call `issuePaymentVoucherForSession({ cashMovementId, billType, ptoVenta })`. A successful payment write therefore does not imply a voucher was issued. Voucher errors are deliberately converted into a payment-success result carrying a voucher status; the UI can show “payment recorded; invoice not issued.”
3. `src/lib/server/payment-voucher.ts::issueCore` authenticates and re-reads the payment under the session business; builds a one-line `Pago parcial` DTO from the payment amount and selected type/POS; claims the attempt with a captured request date; calls `dependencies.afip.prepare(invoice)`; then calls `dependencies.afip.issue(prepared.capability, onDispatch)`.
4. The production adapter calls `prepareAfipVoucherForActor(invoice, user, requestDate, { issuancePurpose: "payment-voucher" })`, then passes the returned opaque handle to `issuePreparedAfipVoucher`. Preparation stores the DTO and credentials in a module-local `WeakMap`; issuance must consume that same prepared handle in the same server execution. The existing full-sale Server Action also prepares and issues through this shared server module. The partial-payment calls are nested server-side calls from `registerPayment`, not a client round-trip between prepare and issue.
5. `src/lib/server/afip-voucher.ts::issuePreparedAfipVoucher` reconstructs a `minimalBillState`, creates `requestBody = { action: "createVoucher", encryptedCert, encryptedKey, arca, billState }`, invokes the supplied durable dispatch callback immediately before transport, then calls `axios.post(functionUrl, requestBody, requestConfig)`. Payment-voucher preparation intentionally disables creation of the ordinary-sale QR attestation; it does not intentionally omit the invoice request body.
6. The partial-payment transport test `ai/features/afip-partial-payment-voucher/payment-voucher-transport-boundary.test.ts` exercises direct prepare/issue and callback order, but its transport assertion checks the selected POS and does **not** assert the complete serialized `billState`/request body through the normal `registerPayment` → payment-service orchestration. The available test coverage therefore does not yet prove the exact reported loss boundary.

### Root-cause conclusion / evidence limit

**Confirmed cause of the apparent split outcome:** payment persistence and voucher issuance are separate phases by design. A payment may be durably recorded while invoice preparation/dispatch/authorization/persistence fails. The form's success state can therefore coexist with no invoice; voucher status and the dispatch phase are authoritative for distinguishing these outcomes.

**The reported empty Cloud Function input is not yet a confirmed root cause in the checked-in code.** At the intended final transport call, the shared adapter constructs a non-empty top-level request object and a `billState`; the source does not establish that the object is actually populated for the production partial-payment invocation, that `axios.post` is reached, or what the remote runtime receives. No captured sanitized production transition data or remote-function source was available in this inspection. Do not label the Cloud Function, QR serializer, or payload schema as the cause without evidence.

The focused implementation/test step must locate the first failing boundary using deterministic assertions at these checkpoints:

| Checkpoint | Expected evidence | Interpretation if missing |
|---|---|---|
| Payment action input → committed movement and voucher attempt | IDs and selected A/B/C/POS are present; saved amount equals normalized movement | Form/action validation or payment reservation boundary |
| `issueCore` → `buildInvoice`/`afip.prepare` | Fresh DTO has valid required invoice fields and exactly one `Pago parcial` line with payment amount | Payment re-fetch, attempt snapshot, date, or DTO construction/normalization boundary |
| `afip.prepare` → `afip.issue` | Successful prepare yields the same opaque capability consumed by issue in the same server invocation | Prepare outcome/opaque-handle (`WeakMap`) handoff boundary; no transport should be inferred |
| Dispatch callback → `axios.post` | Callback completes once, immediately before exactly one POST; callback failure means zero POST | Dispatch/transport boundary |
| `axios.post` arguments → serialized HTTP body | JSON body has `action: "createVoucher"`, non-empty `arca`, and the expected non-empty `billState` fields/products | Adapter body construction or serialization boundary |
| HTTP response → persisted authorized voucher | Parsed response authorizes the same payment and exact amount; persistence marks voucher/attempt authorized | Response parsing, fiscal-total guard, or persistence boundary; not “no request payload” |

Capture only allowlisted booleans/counts/categories (for example `invoice-present`, `products-count`, `post-started`, `dispatch-callback-completed`, and outcome enums). Do not log request/response bodies, QR content, CAE, CUIT, customer data, credentials, full URLs, or raw exceptions. Tests may inspect synthetic request bodies in memory.

## Governing compatibility and QR constraints

- Keep `ai/features/afip-arca-qr-data/SPEC.md` authoritative for fiscal QR payload, server-side proof, partial-voucher QR source, request-date handling, and print DTO trust. Keep `ai/features/afip-arca-qr-svg-display/SPEC.md` authoritative for QR rendering/display.
- Partial-payment QR remains independent from `Order.CAE` and standard-sale `AuthorizedArcaQrGrant`. It is constructed/served from this payment's authorized `PaymentVoucher`, its current authorized attempt and associated server-side business/payment context as currently specified.
- Do not change QR field names, payload values, raw fallback policy, URL construction, attestation/grant policy, date semantics, rendering, or receipt layout to fix invoice request transport. Avoid QR-related edits unless a tested transport boundary demonstrates that the regression lies in an existing QR-only branch; if so, make no semantic changes to the QR contract and document the narrow dependency.
- `issuancePurpose: "payment-voucher"` continues to mean no ordinary-order QR grant is created. It must not suppress or remove the AFIP `billState` request body.

## Required behavior

### P1 — Preserve payment-first safety

1. Record a valid payment exactly once using the existing transaction/idempotency behavior. Invoice issuance remains a post-commit side effect; never hold the payment transaction open across AFIP calls.
2. A definite pre-dispatch failure leaves the payment recorded, marks the voucher/attempt `FAILED`, reports a safe invoice failure, and allows only the existing explicit/revalidated retry behavior.
3. A failure after dispatch may have occurred remains `UNKNOWN`/reconciliation-required and blocks automatic or blind reissue. Do not turn uncertainty into `FAILED` merely to make retry available.
4. An authorized voucher becomes printable only after it has passed existing identity and exact-total checks and has been persisted to the same payment. A persistence failure after possible authorization remains fail-closed (`UNKNOWN`); no second issue is started automatically.
5. A repeated idempotent payment submission, active attempt, or already authorized voucher must not create another movement or duplicate AFIP POST.

### P2 — Preserve the invoice request contract

1. Reconstruct the outgoing invoice on the server from the tenant-scoped payment and the immutable current attempt snapshot. Ignore client-supplied amount, customer/fiscal identity, products, credentials, CAE, or invoice metadata; the public issue boundary remains a payment reference plus allowed type/POS/retry proposal.
2. The outgoing invoice contains exactly one line: description `Pago parcial`, quantity `1`, zero discount, and line/request total equal to the persisted normalized payment amount. Never use the full order amount, prior payments, or remaining balance as this voucher's amount.
3. Preserve the selected supported A/B/C type and server-validated configured POS in both the prepared invoice and the AFIP request. Preserve the existing recipient projection and invoice normalization rules; this feature does not invent an IVA/tax rule.
4. Keep date, `billState`, product rows, and JSON-compatible primitive values through preparation, the opaque prepared-capability handoff, final body construction, and `axios.post`. The adapter must not pass a `PreparedAfipVoucher` across a client/Server Action serialization round-trip; no such round-trip is needed in the current flow.
5. Invoke the durable dispatch callback exactly once, only after deterministic validation/request construction and immediately before the POST. If it fails, do not call `axios.post`. If it succeeds and POST is attempted, preserve existing ambiguous-outcome protection.
6. The existing response parser and persistence checks remain in force. A response is not a successful payment invoice unless CAE identity is valid, returned POS/number are valid, and the trusted authorized total exactly equals the payment amount.

### P3 — Status and print behavior

- The `registerPayment` result must distinguish payment committed from voucher result. UI copy continues to reflect `AUTHORIZED`, `FAILED`, `UNKNOWN`, `PENDING`/`ISSUING`, `MISSING`, and `NOT_REQUIRED` without claiming an invoice exists on payment success alone.
- Only a persisted `AUTHORIZED` voucher is printable. Printing/reprinting is read-only and cannot call issue/retry/reconcile, cannot use the order's CAE, and cannot use browser-supplied QR values.
- Preserve existing QR generation/render behavior only when the persisted payment voucher's current authorized attempt yields a permitted URL/raw QR value. If QR is absent or encoding fails, retain authorized invoice/CAE printing without a QR image, as governed by the existing QR specifications.

## Implementation locations (selected after boundary evidence)

- **Input/form and payment outcome:** `src/app/(protected)/account-ledger/[id]/AddPaymentForm.tsx`; `src/actions/unpaid-orders.ts::registerPayment`.
- **Payment DTO, preparation/dispatch orchestration:** `src/lib/server/payment-voucher.ts` (`buildInvoice`, `issueCore`, `databaseDependencies.afip.prepare/issue`, persistence adapters).
- **Shared prepared-voucher and transport boundary:** `src/lib/server/afip-voucher.ts` (`prepareAfipVoucherForActor`, `issuePreparedAfipVoucher`, `requestBody`, `axios.post`). Make changes here only if the comparison/test proves the shared adapter is where the data is dropped. Preserve full-sale request behavior.
- **Manual create/retry wrapper, only if required:** `src/actions/payment-voucher.ts` and corresponding service methods. Do not route automatic registration through a new client action or introduce an unnecessary endpoint.
- **Focused regression coverage:** `ai/features/afip-partial-payment-voucher/payment-voucher-transport-boundary.test.ts`, existing payment-voucher contract/service/action tests, and a narrow regression test for the full automatic `registerPayment` → issue adapter path. Add/update tests only in the implementation phase.
- **Comparison/control:** shared ordinary flow `src/actions/afip.ts::createAfipVoucherAction` and `src/lib/server/afip-voucher.ts`; UI entry point `src/app/(protected)/newBill/page.tsx` / `src/components/Billing/BillButtons.tsx`. Keep changes payment-scoped unless a shared adapter defect is proven; shared changes must pass ordinary invoice regression tests.

## Acceptance criteria

- **AC-01 — Locate the exact failing boundary:** A focused automatic partial-payment regression asserts the handoff at each table checkpoint above and fails at the first missing/malformed value. The implementation report identifies the first failing input, callback, capability, or HTTP serialization boundary with test evidence. If local Axios arguments are correct and only the remote function reports empty input, evidence identifies the post-Axios/deployment/remote boundary and does not misattribute it to local DTO construction.
- **AC-02 — Complete request at transport:** For each Factura A, B, and C synthetic case, exactly one POST is made after successful prepare and callback. The in-memory serialized JSON body has `action === "createVoucher"`, the selected positive configured POS and type, non-empty bill fields, and exactly one `Pago parcial` product with quantity `1`; request and line totals equal the persisted whole-peso payment amount. No credentials or raw body are logged.
- **AC-03 — Automatic path parity:** A real service-composition test (with DB/AFIP/HTTP boundaries mocked) covers `registerPayment` commit through payment service, prepare capability, callback, and POST. It verifies the selected `cashMovementId`, type and POS survive; it does not stop at directly invoking `prepareAfipVoucherForActor` or `issuePreparedAfipVoucher` with a prebuilt fixture.
- **AC-04 — Payment survives invoice failure:** When validation or preparation fails before dispatch, the payment remains committed once, the voucher is `FAILED`, callback and POST counts are zero, and the user result reports payment recorded but invoice unavailable. A duplicate idempotency submission does not create another payment.
- **AC-05 — Dispatch failure safety:** When callback persistence fails, POST count is zero and outcome is definite `FAILED`. When POST is attempted and the transport outcome is ambiguous, outcome is `UNKNOWN`, reconciliation is required, and explicit retry creates zero additional POSTs until resolved.
- **AC-06 — Authorization persistence safety:** Authorized response with exact payment total, valid CAE/number/POS persists `AUTHORIZED` on that movement's voucher and becomes printable. Wrong/non-whole total or invalid voucher identity does not become printable `AUTHORIZED`; persistence failure after a possible remote authorization is `UNKNOWN` and does not auto-reissue.
- **AC-07 — Opaque handle integrity:** In the automatic server-side flow, the exact capability returned by successful prepare reaches issue without client serialization/reconstruction; it is consumed once. Missing/wrong/invalid capability causes a safe pre-dispatch failure and zero POST, never an empty-body remote call or a false success.
- **AC-08 — Full-sale non-regression:** Existing full-sale Factura A/B/C path still builds its existing request contract and authorizes successfully under its regression tests. A partial-payment fix must not change full-sale QR grant/token handoff or create a standard-sale QR grant for the payment voucher.
- **AC-09 — Partial-payment isolation:** For two payments on one order, each successful voucher uses its own movement ID, amount, attempt, CAE/number/POS and authorized QR data. `Order.CAE`, full order total, sibling payment data and client props do not supply invoice/print fields. The original order invoice metadata remains unchanged through success and failure cases.
- **AC-10 — Safe QR compatibility:** Partial-payment QR contract and visible print behavior remain byte/semantics compatible with `afip-arca-qr-data/SPEC.md` and `afip-arca-qr-svg-display/SPEC.md`. No QR semantic/policy change is needed for a passing transport fix; missing QR remains non-fatal to an otherwise authorized persisted voucher.
- **AC-11 — Privacy:** Automated assertions/review confirm request and response bodies, QR/URL/payload, CAE, CUIT, recipient identifiers, credentials, keys, and raw exception text are absent from added logs and browser-visible failure results. Logs contain only fixed phase/outcome categories and, if already permitted by project policy, non-sensitive failure codes.
- **AC-12 — No external assumption:** The final root-cause claim is supported by a failing/passing local boundary test or sanitized operational evidence. No Cloud Function defect is asserted solely from a remote “empty input” observation, and no live invoice is reissued to diagnose the issue.

## Minimum cases for implementation/QA

1. Successful A/B/C automatic partial-payment issue with selected POS, one partial-payment line, correct amount, complete serialized body, one callback and one POST.
2. Missing/invalid selected type or POS rejected before payment write or voucher issue according to the existing action contract.
3. Missing/cross-tenant payment, failed AFIP eligibility, missing Client/recipient data, invalid amount, and malformed invoice DTO: no cross-tenant read, no POST, payment-vs-invoice outcome preserved.
4. Preparation/normalization/serialization failure: committed payment remains; voucher definite failure; callback/POST absent.
5. Callback failure: zero POST. POST timeout/reset after callback: `UNKNOWN`, no blind retry or duplicate POST.
6. Malformed/authoritative rejection response: preserve existing parser semantics and mark safe failed/unknown outcome as warranted; do not authorize a voucher based only on payment persistence or HTTP success.
7. Exact, mismatched and non-whole authorized totals; valid and invalid CAE/number/POS; persistence failure after remote authorization.
8. Repeated idempotency submission, concurrent duplicate issuance, already-authorized record, active attempt, explicit retry from eligible definite failure, and blocked retry from `UNKNOWN`.
9. Two movements against one order prove each invoice/QR/print DTO is payment-local and original order CAE remains unchanged.
10. Partial QR present, absent, or encoder-failed: the authorized voucher and CAE print correctly; QR source remains this payment's authorized record and no order/client/browser fallback is introduced.

## Explicit exclusions

- Changing the Cloud Function, deploying/configuring it, changing environment variables, or asserting that its code is defective without remote source/evidence.
- Reworking ordinary `/newBill` sale behavior, invoice types, fiscal/tax/IVA rules, payload shape, response parsing, CAE semantics, request authentication, or gateway protocol beyond fixing a proven transport handoff defect.
- Changing QR payload semantics, URL, attestation/grant trust, raw fallback, request-date source, QR SVG/PDF/thermal/partial rendering, or grant/schema/migrations.
- Reissuing an existing payment invoice, automatically retrying uncertain requests, reconciling an uncertain CAE, changing payment balance/accounting/idempotency policy, or moving AFIP calls inside a DB transaction.
- Adding a new endpoint, client-side invoice assembly, or browser-provided fiscal/QR authority.
- Live production AFIP/ARCA issuance as a debugging or acceptance test.
