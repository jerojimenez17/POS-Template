// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerPayment } from "@/actions/unpaid-orders";
import {
  issuePreparedAfipVoucher,
  prepareAfipVoucherForActor,
} from "@/lib/server/afip-voucher";

const { runtime, mocks } = vi.hoisted(() => ({
  runtime: {
    billType: "Factura B" as string,
    ptoVenta: 7,
    configuredPtos: [3, 7],
    orderId: "order-partial-payment",
    movement: null as Record<string, unknown> | null,
    voucher: null as Record<string, unknown> | null,
    attempts: [] as Array<Record<string, unknown>>,
    movementWrites: 0,
    dispatchCallbackCalls: 0,
    reservationReadHasRecipientSnapshot: false,
    preparedInvoice: null as Record<string, unknown> | null,
    preparedCapability: null as unknown,
    issuedCapability: null as unknown,
    postBody: null as Record<string, unknown> | null,
    serializedBody: null as string | null,
    events: [] as string[],
    failPreparation: false,
    failDispatchCallback: false,
    ambiguousPost: false,
  },
  mocks: {
    auth: vi.fn(),
    transaction: vi.fn(),
    cashMovementFindUnique: vi.fn(),
    cashMovementFindFirst: vi.fn(),
    cashMovementCreate: vi.fn(),
    businessFindUnique: vi.fn(),
    voucherFindFirst: vi.fn(),
    voucherFindUnique: vi.fn(),
    voucherCreate: vi.fn(),
    voucherUpdateMany: vi.fn(),
    voucherAttemptFindFirst: vi.fn(),
    voucherAttemptUpdateMany: vi.fn(),
    clientUpdate: vi.fn(),
    orderFindUnique: vi.fn(),
    orderUpdate: vi.fn(),
    axiosPost: vi.fn(),
    requireFeature: vi.fn(),
    credentials: vi.fn(),
    voucherNumber: vi.fn(),
    createQrGrant: vi.fn(),
    pusherTrigger: vi.fn(),
    revalidateTag: vi.fn(),
  },
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.transaction,
    business: { findUnique: mocks.businessFindUnique },
    cashMovement: {
      findUnique: mocks.cashMovementFindUnique,
      findFirst: mocks.cashMovementFindFirst,
      create: mocks.cashMovementCreate,
    },
    paymentVoucher: {
      findFirst: mocks.voucherFindFirst,
      findUnique: mocks.voucherFindUnique,
      create: mocks.voucherCreate,
      updateMany: mocks.voucherUpdateMany,
    },
    paymentVoucherAttempt: {
      findFirst: mocks.voucherAttemptFindFirst,
      updateMany: mocks.voucherAttemptUpdateMany,
    },
  },
}));
vi.mock("axios", () => ({
  default: { post: mocks.axiosPost, isAxiosError: () => false },
}));
vi.mock("@/lib/auth-gates", () => ({ requireFeature: mocks.requireFeature }));
vi.mock("@/lib/server/arca-billing", () => ({
  getArcaCredentialsForBilling: mocks.credentials,
  getVoucherNumberForActor: mocks.voucherNumber,
}));
vi.mock("@/lib/server/authorized-arca-qr-grant", () => ({
  createAuthorizedArcaQrGrant: mocks.createQrGrant,
}));
vi.mock("@/lib/pusher-server", () => ({ pusherServer: { trigger: mocks.pusherTrigger } }));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag, revalidatePath: vi.fn() }));
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: vi.fn() };
});

vi.mock("@/lib/server/afip-voucher", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/afip-voucher")>();
  return {
    ...actual,
    prepareAfipVoucherForActor: vi.fn(async (...args: Parameters<typeof actual.prepareAfipVoucherForActor>) => {
      runtime.events.push("invoice-prepared");
      runtime.preparedInvoice = args[0] as unknown as Record<string, unknown>;
      const result = await actual.prepareAfipVoucherForActor(...args);
      runtime.preparedCapability = "prepared" in result ? result.prepared : null;
      return result;
    }),
    issuePreparedAfipVoucher: vi.fn(async (...args: Parameters<typeof actual.issuePreparedAfipVoucher>) => {
      runtime.events.push("prepared-capability-issued");
      runtime.issuedCapability = args[0];
      return actual.issuePreparedAfipVoucher(...args);
    }),
  };
});

const actor = {
  id: "synthetic-user",
  role: "ADMIN",
  businessId: "synthetic-business",
  business: null,
};
const PAYMENT_AMOUNT = 100;
const CAE = "98765432101234";
const ACCESS_TOKEN = "synthetic-access-secret";
const ENCRYPTED_CERT = "synthetic-encrypted-cert";
const ENCRYPTED_KEY = "synthetic-encrypted-key";
const INTERNAL_KEY = "synthetic-internal-key";
const RECIPIENT_DOCUMENT = "20123456789";

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as RecordValue
    : {};
}

function makeDecimal(value: unknown): { toString: () => string } {
  return { toString: () => String(value) };
}

function currentVoucherWithAttempts(): RecordValue | null {
  if (!runtime.voucher) return null;
  return {
    ...runtime.voucher,
    amount: makeDecimal(runtime.voucher.amount),
    attempts: runtime.attempts.map((attempt) => ({
      ...attempt,
      amount: makeDecimal(attempt.amount),
    })),
  };
}

function durablePaymentLookup(): RecordValue | null {
  if (!runtime.movement) return null;
  const attempt = runtime.attempts.find((candidate) => candidate.attemptNumber === 1);
  return {
    id: runtime.movement.id,
    total: runtime.movement.total,
    orderId: runtime.movement.orderId,
    paidMethod: runtime.movement.paidMethod,
    paymentVoucher: runtime.voucher ? {
      status: runtime.voucher.status,
      billType: runtime.voucher.billType,
      invoicePointOfSale: runtime.voucher.invoicePointOfSale,
      currentAttempt: runtime.voucher.currentAttempt,
      attempts: attempt ? [{
        attemptNumber: attempt.attemptNumber,
        billType: attempt.billType,
        invoicePointOfSale: attempt.invoicePointOfSale,
      }] : [],
    } : null,
  };
}

function afipSnapshot(): RecordValue {
  const typeCode = runtime.billType === "Factura A" ? 1 : runtime.billType === "Factura B" ? 6 : 11;
  const isFacturaC = runtime.billType === "Factura C";
  return {
    version: 1,
    source: "AUTHORIZED_VOUCHER",
    billType: runtime.billType,
    afipVoucherType: typeCode,
    issuerIvaCondition: "Responsable Inscripto",
    buyerIvaCondition: runtime.billType === "Factura B" ? "Consumidor Final" : "Responsable Inscripto",
    currency: "ARS",
    total: PAYMENT_AMOUNT,
    net: isFacturaC ? PAYMENT_AMOUNT : 82.64,
    vat: isFacturaC ? 0 : 17.36,
    nonTaxed: 0,
    exempt: 0,
    otherTaxes: 0,
    iva: isFacturaC ? [] : [{ id: 5, base: 82.64, amount: 17.36 }],
  };
}

function transactionClient(): RecordValue {
  return {
    $queryRaw: vi.fn().mockResolvedValue([]),
    order: {
      findUnique: mocks.orderFindUnique,
      update: mocks.orderUpdate,
    },
    cashMovement: {
      create: mocks.cashMovementCreate,
    },
    paymentVoucher: {
      findFirst: mocks.voucherFindFirst,
      findUnique: mocks.voucherFindUnique,
      create: mocks.voucherCreate,
      updateMany: mocks.voucherUpdateMany,
    },
    paymentVoucherAttempt: {
      findFirst: mocks.voucherAttemptFindFirst,
      updateMany: mocks.voucherAttemptUpdateMany,
    },
    client: { update: mocks.clientUpdate },
  };
}

function configureHarness(billType: string, ptoVenta: number): void {
  runtime.billType = billType;
  runtime.ptoVenta = ptoVenta;
  runtime.configuredPtos = [3, 7];
  runtime.movement = null;
  runtime.voucher = null;
  runtime.attempts = [];
  runtime.movementWrites = 0;
  runtime.dispatchCallbackCalls = 0;
  runtime.reservationReadHasRecipientSnapshot = false;
  runtime.preparedInvoice = null;
  runtime.preparedCapability = null;
  runtime.issuedCapability = null;
  runtime.postBody = null;
  runtime.serializedBody = null;
  runtime.events = [];
  runtime.failPreparation = false;
  runtime.failDispatchCallback = false;
  runtime.ambiguousPost = false;

  const client = {
    id: "synthetic-client",
    name: "Synthetic Recipient",
    cuit: RECIPIENT_DOCUMENT,
    fiscalDocumentType: "CUIT",
    fiscalDocumentNumber: RECIPIENT_DOCUMENT,
    ivaCondition: "Responsable Inscripto",
    balance: 500,
  };
  const order = {
    id: runtime.orderId,
    businessId: "synthetic-business",
    total: 1_000,
    clientId: client.id,
    client,
    clientIvaCondition: "Responsable Inscripto",
    paidStatus: "inpago",
    seller: "Synthetic Seller",
    date: new Date("2026-11-01T12:00:00.000Z"),
    // The full-sale invoice is intentionally not an input to a payment voucher.
    invoice: { cae: "ORIGINAL-ORDER-CAE", billType: "Factura B", invoiceNumber: 14 },
    cashMovements: [{ id: "prior-payment", total: 100, orderId: runtime.orderId }],
  };
  mocks.auth.mockResolvedValue({ user: actor });
  mocks.orderFindUnique.mockResolvedValue(order);
  mocks.orderUpdate.mockResolvedValue({ id: runtime.orderId });
  mocks.clientUpdate.mockResolvedValue({ id: client.id });
  mocks.cashMovementCreate.mockImplementation(async (input: unknown) => {
    const data = record(record(input).data);
    runtime.movementWrites += 1;
    runtime.movement = { id: "synthetic-cash-movement", ...data };
    return runtime.movement;
  });
  mocks.voucherCreate.mockImplementation(async (input: unknown) => {
    const data = record(record(input).data);
    const nestedAttempt = record(record(data.attempts).create);
    runtime.voucher = { id: "synthetic-payment-voucher", ...data, amount: Number(data.amount) };
    runtime.attempts = [{ ...nestedAttempt }];
    return runtime.voucher;
  });
  mocks.cashMovementFindUnique.mockImplementation(async () => durablePaymentLookup());
  mocks.cashMovementFindFirst.mockImplementation(async () => {
    runtime.events.push("payment-reloaded");
    if (!runtime.movement) return null;
    return {
      ...runtime.movement,
      business: { id: "synthetic-business", cuit: "30-71234567-8", ptoVenta: runtime.configuredPtos },
      order: {
        id: runtime.orderId,
        businessId: "synthetic-business",
        total: order.total,
        seller: order.seller,
        date: order.date,
        client: { ...client },
      },
    };
  });
  mocks.voucherFindFirst.mockImplementation(async (input: unknown) => {
    const query = record(input);
    if ("attempts" in record(query.include)) {
      runtime.events.push("voucher-reservation-read");
      runtime.reservationReadHasRecipientSnapshot = Object.prototype.hasOwnProperty.call(
        runtime.attempts[0] ?? {},
        "recipientSnapshot",
      );
    }
    return currentVoucherWithAttempts();
  });
  mocks.voucherFindUnique.mockImplementation(async () => currentVoucherWithAttempts());
  mocks.voucherAttemptFindFirst.mockImplementation(async () => runtime.attempts[0] ?? null);
  mocks.voucherAttemptUpdateMany.mockImplementation(async (input: unknown) => {
    const where = record(record(input).where);
    const data = record(record(input).data);
    const status = where.status;
    const attempt = runtime.attempts.find((candidate) => candidate.attemptNumber === where.attemptNumber)
      ?? runtime.attempts[0];
    const statusIn = record(status).in;
    const matchesStatus = status === undefined
      || attempt?.status === status
      || (Array.isArray(status) && status.includes(attempt?.status))
      || (Array.isArray(statusIn) && statusIn.includes(attempt?.status));
    if (attempt && matchesStatus) {
      Object.assign(attempt, data);
      return { count: 1 };
    }
    return { count: 0 };
  });
  mocks.voucherUpdateMany.mockImplementation(async (input: unknown) => {
    const where = record(record(input).where);
    const data = record(record(input).data);
    if (data.status === "ISSUING") {
      runtime.dispatchCallbackCalls += 1;
      runtime.events.push("dispatch-callback");
      if (runtime.failDispatchCallback) throw new Error("synthetic dispatch persistence failure");
    }
    const status = where.status;
    const statusIn = record(status).in;
    const matchesStatus = status === undefined
      || runtime.voucher?.status === status
      || (Array.isArray(status) && status.includes(runtime.voucher?.status))
      || (Array.isArray(statusIn) && statusIn.includes(runtime.voucher?.status));
    if (!runtime.voucher || !matchesStatus) {
      return { count: 0 };
    }
    Object.assign(runtime.voucher, data);
    return { count: 1 };
  });
  mocks.businessFindUnique.mockImplementation(async (input: unknown) => {
    const select = record(record(input).select);
    if ("ptoVenta" in select) return { ptoVenta: runtime.configuredPtos };
    return {
      id: "synthetic-business",
      accountStatus: "ACTIVE",
      features: { hasAfipBilling: true },
    };
  });
  mocks.transaction.mockImplementation(async (...args: unknown[]) => {
    const callback = args[0];
    if (typeof callback !== "function") throw new Error("Expected a transaction callback");
    const wasCommitted = runtime.movement !== null;
    const result = await (callback as (tx: unknown) => Promise<unknown>)(transactionClient());
    if (!wasCommitted && runtime.movement) runtime.events.push("payment-committed");
    return result;
  });
  mocks.requireFeature.mockResolvedValue({ success: true, data: actor });
  mocks.credentials.mockImplementation(async () => runtime.failPreparation
    ? { error: "synthetic credential failure: must not reach caller" }
    : { success: {
      cuit: "30712345678",
      cert: ENCRYPTED_CERT,
      key: ENCRYPTED_KEY,
      ptoVentas: runtime.configuredPtos,
    } });
  mocks.voucherNumber.mockResolvedValue({ success: 76 });
  mocks.axiosPost.mockImplementation(async (...args: unknown[]) => {
    runtime.events.push("axios-post");
    const requestBody = record(args[1]);
    runtime.serializedBody = JSON.stringify(requestBody);
    runtime.postBody = JSON.parse(runtime.serializedBody) as RecordValue;
    if (runtime.ambiguousPost) throw new Error("synthetic socket reset after dispatch");
    return {
      status: 200,
      data: {
        success: true,
        data: {
          CAE,
          nroCbte: 77,
          ptoVenta: runtime.ptoVenta,
          fiscalSnapshot: afipSnapshot(),
        },
      },
    };
  });
  mocks.createQrGrant.mockResolvedValue({ token: "unused-payment-voucher-grant" });
  mocks.pusherTrigger.mockResolvedValue(undefined);
  mocks.revalidateTag.mockReturnValue(undefined);
}

function paymentInput(billType: string, idempotencyKey: string): RecordValue {
  return {
    orderId: runtime.orderId,
    idempotencyKey,
    amount: PAYMENT_AMOUNT,
    paymentMethod: "Efectivo",
    businessId: "synthetic-business",
    billType,
    ptoVenta: runtime.ptoVenta,
  };
}

function assertAutomaticBoundaryReached(result: unknown): void {
  const stages = [
    "payment-committed",
    "payment-reloaded",
    "voucher-reservation-read",
    "invoice-prepared",
    "prepared-capability-issued",
    "dispatch-callback",
    "axios-post",
  ];
  const observed = runtime.events;
  const firstMissing = stages.find((stage, index) => {
    const position = observed.indexOf(stage);
    return position < 0 || (index > 0 && position <= observed.indexOf(stages[index - 1] as string));
  });
  const actionOutcome = record(record(result).data);
  expect(
    firstMissing,
    `first missing automatic registerPayment boundary: ${String(firstMissing)} (issueCore DTO -> afip.prepare); `
      + `the attempt snapshot is persisted=${runtime.reservationReadHasRecipientSnapshot}; `
      + `safe voucher outcome=${String(actionOutcome.voucherStatus)}; observed stages: ${observed.join(" -> ")}`,
  ).toBeUndefined();
}

function expectCompletePaymentRequest(): void {
  expect(runtime.serializedBody).toBeTruthy();
  expect(runtime.postBody).toMatchObject({
    action: "createVoucher",
    arca: {
      accessToken: ACCESS_TOKEN,
      puntoVenta: runtime.ptoVenta,
      tipoFactura: runtime.billType === "Factura A" ? 1 : runtime.billType === "Factura B" ? 6 : 11,
    },
    billState: {
      id: "synthetic-cash-movement",
      billType: runtime.billType,
      seller: "Synthetic Seller",
      typeDocument: "CUIT",
      client: "Synthetic Recipient",
      clientIvaCondition: runtime.billType === "Factura B" ? "Consumidor Final" : "Responsable Inscripto",
      discount: 0,
      total: PAYMENT_AMOUNT,
      totalWithDiscount: PAYMENT_AMOUNT,
      date: expect.any(String),
      products: [{
        id: "synthetic-cash-movement",
        description: "Pago parcial",
        amount: 1,
        price: PAYMENT_AMOUNT,
        salePrice: PAYMENT_AMOUNT,
      }],
    },
  });
  const billState = record(runtime.postBody?.billState);
  expect(Object.keys(billState).length).toBeGreaterThan(10);
  expect(billState.products).toHaveLength(1);
}

describe("automatic account-ledger payment to AFIP JSON transport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("AFIP_SDK_ACCESS_TOKEN", ACCESS_TOKEN);
    vi.stubEnv("INTERNAL_AFIP_API_KEY", INTERNAL_KEY);
    vi.stubEnv("NEXT_PUBLIC_AFIP_FUNCTION_URL", "https://afip.synthetic.invalid/create-voucher");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([
    ["Factura A", 3, 1],
    ["Factura B", 7, 6],
    ["Factura C", 3, 11],
  ] as const)(
    "%s preserves the committed movement through preparation, the opaque capability, callback, and serialized POST",
    async (billType, ptoVenta, afipType) => {
      configureHarness(billType, ptoVenta);

      const result = await registerPayment(paymentInput(
        billType,
        `00000000-0000-4000-8000-${afipType.toString().padStart(12, "0")}`,
      ));

      assertAutomaticBoundaryReached(result);
      expect(result).toEqual({
        success: true,
        data: { paymentRecorded: true, voucherStatus: "AUTHORIZED" },
      });
      expect(runtime.movementWrites).toBe(1);
      expect(runtime.movement).toMatchObject({ id: "synthetic-cash-movement", total: PAYMENT_AMOUNT });
      expect(runtime.voucher).toMatchObject({ status: "AUTHORIZED" });
      expect(Number(runtime.voucher?.amount)).toBe(Number(runtime.movement?.total));
      expect(Number(runtime.voucher?.amount)).toBe(PAYMENT_AMOUNT);
      expect(runtime.preparedInvoice).toMatchObject({
        id: "synthetic-cash-movement",
        billType,
        ptoVenta,
        total: PAYMENT_AMOUNT,
        totalWithDiscount: PAYMENT_AMOUNT,
        products: [{ description: "Pago parcial", amount: 1, price: PAYMENT_AMOUNT, salePrice: PAYMENT_AMOUNT }],
      });
      expect(runtime.preparedInvoice?.products).toHaveLength(1);
      expect(runtime.preparedCapability).not.toBeNull();
      expect(runtime.issuedCapability).toBe(runtime.preparedCapability);
      expect(vi.mocked(prepareAfipVoucherForActor)).toHaveBeenCalledTimes(1);
      expect(vi.mocked(issuePreparedAfipVoucher)).toHaveBeenCalledTimes(1);
      expect(runtime.dispatchCallbackCalls).toBe(1);
      expect(mocks.axiosPost).toHaveBeenCalledTimes(1);
      expectCompletePaymentRequest();
      expect(runtime.events.indexOf("payment-committed")).toBeLessThan(runtime.events.indexOf("payment-reloaded"));
      expect(runtime.events.indexOf("dispatch-callback")).toBeLessThan(runtime.events.indexOf("axios-post"));

      // Payment vouchers deliberately do not create the ordinary-sale QR grant.
      expect(mocks.createQrGrant).not.toHaveBeenCalled();
    },
  );

  it("keeps the payment committed and reports a safe FAILED result when voucher preparation fails", async () => {
    configureHarness("Factura B", 7);
    runtime.failPreparation = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const input = paymentInput("Factura B", "00000000-0000-4000-8000-000000000104");

    const result = await registerPayment(input);
    const replay = await registerPayment(input);

    expect(result).toMatchObject({
      success: true,
      data: { paymentRecorded: true, voucherStatus: "FAILED" },
    });
    expect(runtime.movementWrites).toBe(1);
    expect(runtime.movement).toMatchObject({ total: PAYMENT_AMOUNT });
    expect(runtime.voucher).toMatchObject({ status: "FAILED" });
    expect(mocks.credentials).toHaveBeenCalledTimes(1);
    expect(replay).toMatchObject({ success: true, data: { paymentRecorded: true, voucherStatus: "FAILED" } });
    expect(runtime.movementWrites).toBe(1);
    expect(runtime.dispatchCallbackCalls).toBe(0);
    expect(mocks.axiosPost).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toMatch(/credential failure|synthetic-encrypted|access-secret|private-key/i);
    expect(JSON.stringify([...consoleError.mock.calls, ...consoleWarn.mock.calls]))
      .not.toMatch(/credential failure|synthetic-encrypted|access-secret|private-key|20123456789/);
  });

  it("does not POST when the automatic durable dispatch callback fails", async () => {
    configureHarness("Factura A", 3);
    runtime.failDispatchCallback = true;

    const result = await registerPayment(paymentInput(
      "Factura A",
      "00000000-0000-4000-8000-000000000201",
    ));

    expect(result).toMatchObject({
      success: true,
      data: { paymentRecorded: true, voucherStatus: "FAILED" },
    });
    expect(runtime.movementWrites).toBe(1);
    expect(runtime.dispatchCallbackCalls).toBe(1);
    expect(mocks.axiosPost).not.toHaveBeenCalled();
    expect(runtime.voucher).toMatchObject({ status: "FAILED" });
  });

  it("keeps an ambiguous automatic POST UNKNOWN and an idempotent replay does not issue again", async () => {
    configureHarness("Factura C", 3);
    runtime.ambiguousPost = true;
    const input = paymentInput("Factura C", "00000000-0000-4000-8000-000000000301");

    const first = await registerPayment(input);
    const second = await registerPayment(input);

    expect(first).toMatchObject({
      success: true,
      data: { paymentRecorded: true, voucherStatus: "UNKNOWN", reconciliationRequired: true },
    });
    expect(second).toEqual(first);
    expect(runtime.voucher).toMatchObject({ status: "UNKNOWN" });
    expect(runtime.movementWrites).toBe(1);
    expect(runtime.dispatchCallbackCalls).toBe(1);
    expect(mocks.axiosPost).toHaveBeenCalledTimes(1);
    expect(mocks.createQrGrant).not.toHaveBeenCalled();
    expect(JSON.stringify(first)).not.toMatch(/synthetic socket reset|synthetic-encrypted|access-secret|98765432101234/);
  });
});
