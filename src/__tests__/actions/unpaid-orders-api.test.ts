// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError, apiFetch } from "@/lib/api/client";
import {
  addItemsToOrder,
  cancelUnpaidOrder,
  createUnpaidOrder,
  getClientUnpaidOrders,
  getUnpaidOrders,
  registerPayment,
  removeOrderItem,
  updateOrderDiscount,
  updateOrderItem,
} from "@/actions/unpaid-orders";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
  ),
  ApiRequestError: class ApiRequestError extends Error {
    status: number;
    code: string;

    constructor(status = 500, code = "API_ERROR", message = "API error") {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({
    user: { businessId: "business-123", email: "seller@example.com" },
  }),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock("@/lib/auth-gates", () => ({
  requireFeature: vi.fn().mockResolvedValue({ success: true }),
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
}));

const summary = (overrides: Record<string, unknown> = {}) => ({
  id: "order-1",
  date: "2026-12-01T10:00:00.000Z",
  total: "150.50",
  status: "confirmado",
  paid_status: "inpago",
  client_id: "client-1",
  client_name: "Cliente Uno",
  client_balance: "500.00",
  notes: "nota",
  items_count: 2,
  ...overrides,
});

const detail = (overrides: Record<string, unknown> = {}) => ({
  ...summary(overrides),
  discount_percentage: "10.00",
  discount_amount: "15.05",
  seller: "seller@example.com",
  paid_amount: "50.00",
  remaining: "100.50",
  fiscal_pending: false,
  items: [
    {
      id: "item-1",
      product_id: "product-1",
      code: "P1",
      description: "Producto",
      price: "10.00",
      quantity: "2.000",
      sub_total: "20.00",
    },
  ],
  payments: [
    {
      movement_id: "movement-1",
      payment_voucher_id: "voucher-1",
      voucher_status: "PENDING",
      amount: "50.00",
      payment_method: "Efectivo",
      bill_type: "Factura B",
      date: "2026-12-01T11:00:00.000Z",
    },
  ],
});

const page = (data: unknown[], meta: Record<string, unknown> = {}) => ({
  data,
  page: { next_cursor: null, has_more: false, limit: 100, ...meta },
});

describe("unpaid-orders server actions — API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps a paginated ledger page to AccountLedgerOrder", async () => {
    vi.mocked(apiFetch).mockResolvedValue(
      page([summary()], { next_cursor: "cursor-2", has_more: true, limit: 100 }),
    );

    const result = await getUnpaidOrders({
      businessId: "business-123",
      status: "inpago",
      search: "  cliente  ",
      limit: 25,
      cursor: "cursor-1",
    });

    expect(apiFetch).toHaveBeenCalledWith(
      "/unpaid-orders?status=inpago&search=cliente&limit=100&cursor=cursor-1",
    );
    expect(result).toEqual({
      success: true,
      data: {
        orders: [
          {
            id: "order-1",
            date: new Date("2026-12-01T10:00:00.000Z"),
            total: 150.5,
            status: "confirmado",
            paidStatus: "inpago",
            clientId: "client-1",
            client: { id: "client-1", name: "Cliente Uno", balance: 500 },
            notes: "nota",
          },
        ],
        nextCursor: "cursor-2",
        hasMore: true,
      },
    });
  });

  it("keeps the legacy raw-array response when no pagination fields are supplied", async () => {
    vi.mocked(apiFetch).mockResolvedValue(page([summary()]));

    const result = await getUnpaidOrders({ businessId: "business-123" });

    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders?limit=100");
    expect(result.success).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it("clamps a configurable tab limit to the requested window", async () => {
    vi.mocked(apiFetch).mockResolvedValue(page([summary()]));

    await getUnpaidOrders({
      businessId: "business-123",
      status: "pago",
      limit: 250,
    });

    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders?status=pago&limit=100");
  });

  it("loads a single order through the detail endpoint", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail());

    const result = await getUnpaidOrders({
      businessId: "business-123",
      orderId: "order-1",
    });

    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1");
    expect(result.success).toBe(true);
    const orders = result.data as Array<Record<string, unknown>>;
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      id: "order-1",
      paidStatus: "inpago",
      discountPercentage: 10,
      discountAmount: 15.05,
      items: [
        {
          id: "item-1",
          productId: "product-1",
          price: 10,
          quantity: 2,
          subTotal: 20,
        },
      ],
      cashMovements: [
        {
          id: "movement-1",
          total: 50,
          paidMethod: "Efectivo",
          paymentVoucher: { status: "PENDING", billType: "Factura B" },
        },
      ],
    });
  });

  it("returns an empty legacy array when the order detail is not found", async () => {
    vi.mocked(apiFetch).mockRejectedValue(
      new ApiRequestError(404, "NOT_FOUND", "La orden no existe."),
    );

    const result = await getUnpaidOrders({ businessId: "business-123", orderId: "missing" });

    expect(result).toEqual({ success: true, data: [] });
  });

  it("creates an unpaid order with server-owned item pricing", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail({ notes: null }));

    const result = await createUnpaidOrder({
      clientId: "client-1",
      businessId: "business-123",
      items: [
        {
          productId: "product-1",
          code: "P1",
          description: "Producto",
          price: 999,
          quantity: 2,
          subTotal: 1998,
        },
      ],
      total: 1998,
      discount: 10,
      notes: "nota",
    });

    expect(result.success).toBe(true);
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders", {
      method: "POST",
      json: {
        client_id: "client-1",
        items: [{ product_id: "product-1", quantity: 2 }],
        discount_percentage: 10,
        notes: "nota",
        seller: null,
        status: "confirmado",
      },
    });
  });

  it("adds items through POST /unpaid-orders/{id}/items", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail());

    const result = await addItemsToOrder({
      orderId: "order-1",
      businessId: "business-123",
      items: [
        {
          productId: "product-1",
          price: 100,
          quantity: 3,
          subTotal: 300,
        },
      ],
    });

    expect(result).toEqual({ success: true });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/items", {
      method: "POST",
      json: { items: [{ product_id: "product-1", quantity: 3 }] },
    });
  });

  it("updates an item quantity through PATCH /unpaid-orders/{id}/items/{itemId}", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail());

    const result = await updateOrderItem({
      itemId: "item-1",
      orderId: "order-1",
      quantity: 5,
    });

    expect(result).toEqual({ success: true });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/items/item-1", {
      method: "PATCH",
      json: { quantity: 5 },
    });
  });

  it("supports a price-only item edit through the API", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail());

    const result = await updateOrderItem({
      itemId: "item-1",
      orderId: "order-1",
      price: 75,
    });

    expect(result).toEqual({ success: true });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/items/item-1", {
      method: "PATCH",
      json: { price: 75 },
    });
  });

  it("removes an item through DELETE /unpaid-orders/{id}/items/{itemId}", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail());

    const result = await removeOrderItem({
      itemId: "item-1",
      orderId: "order-1",
    });

    expect(result).toEqual({ success: true });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/items/item-1", {
      method: "DELETE",
    });
  });

  it("maps the discount update response to the legacy totals", async () => {
    vi.mocked(apiFetch).mockResolvedValue(detail({ total: "135.45", discount_amount: "15.05" }));

    const result = await updateOrderDiscount({
      orderId: "order-1",
      discountPercentage: 10,
      businessId: "business-123",
    });

    expect(result).toEqual({
      success: true,
      data: { newTotal: 135.45, newDiscountAmount: 15.05 },
    });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/discount", {
      method: "PATCH",
      json: { discount_percentage: 10 },
    });
  });

  it("cancels an order through POST /unpaid-orders/{id}/cancel", async () => {
    vi.mocked(apiFetch).mockResolvedValue(undefined);

    const result = await cancelUnpaidOrder({
      orderId: "order-1",
      businessId: "business-123",
    });

    expect(result).toEqual({ success: true });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/cancel", {
      method: "POST",
    });
  });

  it("registers a payment with the idempotency header and maps the voucher status", async () => {
    vi.mocked(apiFetch).mockResolvedValue({
      movement_id: "movement-1",
      payment_voucher_id: "voucher-1",
      voucher_status: "PENDING",
      amount: "20.00",
      remaining: "80.00",
      order_paid_status: "inpago",
      fiscal_pending: true,
    });

    const result = await registerPayment({
      orderId: "order-1",
      idempotencyKey: "c91d6534-c340-4abe-b340-e875c4ef0999",
      amount: 20,
      paymentMethod: "Efectivo",
      businessId: "business-123",
      billType: "Factura B",
      ptoVenta: 3,
    });

    expect(result).toEqual({
      success: true,
      data: { paymentRecorded: true, voucherStatus: "PENDING" },
    });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/payments", {
      method: "POST",
      headers: { "Idempotency-Key": "c91d6534-c340-4abe-b340-e875c4ef0999" },
      json: {
        amount: 20,
        payment_method: "Efectivo",
        bill_type: "Factura B",
        pto_venta: 3,
      },
    });
  });

  it("maps an overpayment API error to the legacy message", async () => {
    vi.mocked(apiFetch).mockRejectedValue(
      new ApiRequestError(422, "UNPROCESSABLE", "El pago supera el saldo pendiente."),
    );

    const result = await registerPayment({
      orderId: "order-1",
      idempotencyKey: "c91d6534-c340-4abe-b340-e875c4ef0999",
      amount: 20,
      paymentMethod: "Efectivo",
      businessId: "business-123",
      billType: "Remito",
    });

    expect(result).toEqual({
      success: false,
      error: "El pago no puede exceder el saldo pendiente",
    });
  });

  it("maps an idempotency conflict to the legacy message", async () => {
    vi.mocked(apiFetch).mockRejectedValue(
      new ApiRequestError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "La clave de idempotencia ya fue usada con otro payload.",
      ),
    );

    const result = await registerPayment({
      orderId: "order-1",
      idempotencyKey: "c91d6534-c340-4abe-b340-e875c4ef0999",
      amount: 20,
      paymentMethod: "Efectivo",
      businessId: "business-123",
      billType: "Remito",
    });

    expect(result).toEqual({
      success: false,
      error: "La clave de confirmación ya fue utilizada para otro pago",
    });
  });

  it("rejects Remito with a point of sale before calling the API", async () => {
    const result = await registerPayment({
      orderId: "order-1",
      idempotencyKey: "c91d6534-c340-4abe-b340-e875c4ef0999",
      amount: 20,
      paymentMethod: "Efectivo",
      businessId: "business-123",
      billType: "Remito",
      ptoVenta: 3,
    });

    expect(result).toEqual({ success: false, error: "Los datos del pago no son válidos" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("maps client unpaid orders from the clients endpoint", async () => {
    vi.mocked(apiFetch).mockResolvedValue([
      {
        id: "order-1",
        total: "150.50",
        date: "2026-12-01T10:00:00.000Z",
        items_count: 2,
        status: "confirmado",
        paid_status: "inpago",
      },
    ]);

    const result = await getClientUnpaidOrders("client-1", "business-123");

    expect(result).toEqual({
      success: true,
      data: [
        {
          id: "order-1",
          total: 150.5,
          date: new Date("2026-12-01T10:00:00.000Z"),
          itemsCount: 2,
          status: "confirmado",
          paidStatus: "inpago",
        },
      ],
    });
    expect(apiFetch).toHaveBeenCalledWith("/clients/client-1/unpaid-orders");
  });

  it("rejects a mismatched legacy businessId before calling the API", async () => {
    const result = await getClientUnpaidOrders("client-1", "other-business");

    expect(result).toEqual({ success: false, error: "No autorizado" });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
