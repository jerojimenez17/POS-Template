import { beforeEach, describe, expect, it, vi } from "vitest";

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
    user: {
      id: "user-1",
      email: "admin@example.com",
      name: "Admin",
      businessId: "business-1",
      role: "ADMIN",
    },
  }),
}));

vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
  requireFeature: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn().mockResolvedValue({}) },
}));

vi.mock("@/lib/daily-limits", () => ({
  getDailyUsage: vi.fn().mockResolvedValue({ productsCreated: 0 }),
  checkDailyLimit: vi.fn().mockResolvedValue({ allowed: true, limit: 999999 }),
  incrementDailyUsage: vi.fn().mockResolvedValue(undefined),
}));

const saleItem = {
  id: "item-1",
  product_id: "product-1",
  code: "P1",
  description: "Product",
  cost_price: "50.00",
  unit_price: "100.00",
  quantity: "2",
  subtotal: "200.00",
  added_at: "2026-12-01T00:00:00Z",
};

const sale = {
  id: "sale-1",
  date: "2026-12-01T00:00:00Z",
  total: "200.00",
  status: "confirmado",
  paid_status: "pago",
  notes: null,
  payment_method: "Efectivo",
  payment_method2: null,
  total_method2: null,
  discount_percentage: "0",
  discount_amount: "0.00",
  seller: "admin@example.com",
  client_id: null,
  client_name: null,
  client_iva_condition: null,
  client_document_type: null,
  client_document_number: null,
  cashbox_session_id: "session-1",
  bill_type: "Factura B",
  afip_voucher_type: 6,
  invoice_number: 7,
  invoice_point_of_sale: 1,
  invoice_issued_at: "2026-12-01T00:00:00Z",
  cae: { CAE: "12345678901234" },
  fiscal_snapshot: { total: "200.00" },
  items: [saleItem],
  cash_movement_ids: ["movement-1"],
};

const invoice = {
  order_id: "sale-1",
  bill_type: "Factura B",
  afip_voucher_type: 6,
  cae: "12345678901234",
  cae_vencimiento: "20261231",
  voucher_number: 7,
  point_of_sale: 1,
  issued_at: "2026-12-01T00:00:00Z",
  qr_data: "qr",
  fiscal_snapshot: { total: "200.00" },
};

describe("frontend API migration contracts", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockReset();
  });

  it("creates sales through /sales with server-owned pricing and fiscal client data", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(sale);
    const { processSaleAction } = await import("@/actions/sales/process");

    const result = await processSaleAction({
      total: 200,
      seller: "admin@example.com",
      discount: 10,
      paidMethod: "Efectivo",
      clientId: "client-1",
      clientIvaCondition: "RESPONSABLE_INSCRIPTO",
      clientDocumentType: "CUIT",
      clientDocumentNumber: "20123456789",
      products: [
        {
          id: "product-1",
          code: "P1",
          description: "Product",
          price: 50,
          salePrice: 100,
          amount: 2,
        },
      ],
    });

    expect(result).toEqual({ success: true, orderId: "sale-1" });
    expect(apiFetch).toHaveBeenCalledWith(
      "/sales",
      expect.objectContaining({
        method: "POST",
        json: expect.objectContaining({
          items: [{ product_id: "product-1", quantity: 2 }],
          client_iva_condition: "RESPONSABLE_INSCRIPTO",
          client_document_type: "CUIT",
          client_document_number: "20123456789",
        }),
      }),
    );
  });

  it("updates sales through PATCH /sales/{id}", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(sale);
    const { updateOrderAction } = await import("@/actions/sales/process");

    const result = await updateOrderAction("sale-1", {
      total: 200,
      seller: "admin@example.com",
      paidMethod: "Efectivo",
      products: [
        {
          id: "product-1",
          code: "P1",
          description: "Product",
          amount: 2,
        },
      ],
    });

    expect(result).toEqual({ success: true, orderId: "sale-1" });
    expect(apiFetch).toHaveBeenCalledWith(
      "/sales/sale-1",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("maps returned products to order items for /sales/{id}/returns", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(sale)
      .mockResolvedValueOnce({ id: "return-1", total: "100.00" });
    const { processReturnAction } = await import("@/actions/sales/process");

    const result = await processReturnAction({
      orderId: "sale-1",
      reason: "Devolución",
      items: [{ productId: "product-1", quantity: 1, refundAmount: 100 }],
    });

    expect(result).toEqual({ success: true, returnId: "return-1" });
    expect(apiFetch).toHaveBeenLastCalledWith(
      "/sales/sale-1/returns",
      expect.objectContaining({
        method: "POST",
        json: {
          items: [
            {
              order_item_id: "item-1",
              quantity: 1,
              refund_amount: 100,
            },
          ],
          reason: "Devolución",
        },
      }),
    );
  });

  it("issues invoices through /fiscal/invoices and maps the legacy CAE DTO", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(invoice);
    const { createAfipVoucherAction } = await import("@/actions/afip");

    const result = await createAfipVoucherAction({
      id: "sale-1",
      billType: "Factura B",
      ptoVenta: 1,
      products: [],
    });

    expect(result).toMatchObject({
      success: true,
      data: {
        cae: "12345678901234",
        nroComprobante: 7,
        ptoVenta: 1,
        qrData: "qr",
      },
    });
    expect(apiFetch).toHaveBeenCalledWith("/fiscal/invoices", {
      method: "POST",
      json: {
        order_id: "sale-1",
        bill_type: "Factura B",
        point_of_sale: 1,
      },
    });
  });

  it("issues credit notes through the API with idempotency", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      order_id: "sale-1",
      sale_return_id: "return-1",
      bill_type: "Nota de Crédito B",
      afip_voucher_type: 8,
      cae: "12345678901234",
      voucher_number: 3,
      point_of_sale: 1,
      total: "200.00",
      issued_at: "2026-12-01T00:00:00Z",
      qr_data: "qr",
      fiscal_snapshot: {},
    });
    const { createCreditNoteAction } = await import("@/actions/sales/credit-note");

    const result = await createCreditNoteAction({
      orderId: "sale-1",
      idempotencyKey: "idem-1",
      confirmed: true,
    });

    expect(result).toEqual({
      success: true,
      data: {
        creditNoteCAE: "12345678901234",
        creditNoteNumber: 3,
        creditNotePointOfSale: 1,
      },
    });
    expect(apiFetch).toHaveBeenCalledWith(
      "/fiscal/credit-notes",
      expect.objectContaining({
        headers: { "Idempotency-Key": "idem-1" },
      }),
    );
  });

  it("gets the next voucher number from the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({ number: 9 });
    const { getVoucherNumberAction } = await import("@/actions/voucher");

    expect(await getVoucherNumberAction(1, 6)).toEqual({ success: 9 });
    expect(apiFetch).toHaveBeenCalledWith(
      "/fiscal/vouchers/next-number?point_of_sale=1&voucher_type=6",
    );
  });

  it("reads and updates ARCA configuration through the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        cuit: "20123456789",
        razon_social: "Demo",
        inicio_actividades: "2020-01-01T00:00:00Z",
        condicion_iva: "RESPONSABLE_INSCRIPTO",
        address: null,
        qz_tray: false,
        pto_venta: [1],
        cert_configured: true,
        key_configured: true,
      })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ points: [1] });
    const { getBusinessArcaData, updateBusinessArcaData } = await import(
      "@/actions/arca"
    );

    const read = await getBusinessArcaData("business-1");
    expect(read.success).toMatchObject({
      cuit: "20123456789",
      cert: "CONFIGURADO",
      key: "CONFIGURADO",
    });

    const update = await updateBusinessArcaData("business-1", {
      cuit: "20123456786",
      razonSocial: "Demo",
      inicioActividades: new Date("2020-01-01T00:00:00Z"),
      condicionIva: "RESPONSABLE_INSCRIPTO",
      ptoVenta: [1],
    });
    expect(update).toEqual({ success: "Datos de ARCA actualizados" });
  });

  it("creates budgets through /quotations", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "quote-1" });
    const { createBudgetAction } = await import("@/actions/budget");

    const result = await createBudgetAction({
      total: 100,
      seller: "admin@example.com",
      discount: 0,
      products: [
        {
          id: "product-1",
          code: "P1",
          description: "Product",
          amount: 1,
        },
      ],
    });

    expect(result).toEqual({ success: true, orderId: "quote-1" });
    expect(apiFetch).toHaveBeenCalledWith(
      "/quotations",
      expect.objectContaining({
        method: "POST",
        json: expect.objectContaining({
          items: [{ product_id: "product-1", quantity: 1 }],
        }),
      }),
    );
  });

  it("maps sale history and sellers from the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce([
        {
          id: "history-1",
          order_id: "sale-1",
          version: 1,
          type: "ORDER_CREATED",
          message: null,
          changes: null,
          snapshot: null,
          date: "2026-12-01T00:00:00Z",
          updated_by_id: "user-1",
          updated_by_name: "Admin",
          updated_by_email: "admin@example.com",
        },
      ])
      .mockResolvedValueOnce(["admin@example.com"]);
    const { getSaleHistoryAction } = await import("@/actions/sales/get-sale-history");
    const { getUniqueSellersAction } = await import("@/actions/sales/unique-sellers");

    const history = await getSaleHistoryAction("sale-1");
    expect(history[0]).toMatchObject({
      id: "history-1",
      orderId: "sale-1",
      updatedBy: { name: "Admin", email: "admin@example.com" },
    });
    expect(await getUniqueSellersAction()).toEqual(["admin@example.com"]);
  });

  it("maps the API sales page into BillState", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [sale],
      page: { next_cursor: "next", has_more: true, limit: 100 },
    });
    const { getSalesAction } = await import("@/actions/sales/get-sales");

    const result = await getSalesAction({
      filters: {
        documentTypes: ["FACTURA"],
        paymentMethods: ["Efectivo"],
      },
    });

    expect(result.sales[0]).toMatchObject({
      id: "sale-1",
      total: 200,
      billType: "Factura B",
      paidMethod: "Efectivo",
    });
    expect(result.nextCursor).toBe("next");
  });

  it("maps API daily reports and cashbox balances", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        order_count: 1,
        return_count: 0,
        total_sales: "200.00",
        total_discounts: "0.00",
        total_returns: "0.00",
        net_total: "200.00",
        payment_methods: { Efectivo: "200.00" },
        stock_movement_count: 0,
        stock_activity: { outs: [], ins: [] },
      })
      .mockResolvedValueOnce([
        { id: "cashbox-1", name: "Caja", total: "150.00" },
      ]);
    const { getDailyReportAction } = await import("@/actions/sales/history");
    const { getBusinessBalanceAction } = await import("@/actions/billing");

    const report = await getDailyReportAction(new Date("2026-12-01T00:00:00Z"));
    expect(report).toMatchObject({
      success: true,
      data: { totalSales: 200, orderCount: 1 },
    });
    expect(await getBusinessBalanceAction()).toBe(150);
  });

  it("loads the public catalog and creates public orders via slug endpoints", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        data: [
          {
            id: "product-1",
            code: "P1",
            codebar: null,
            description: "Product",
            category: "Cat",
            brand: "Brand",
            price: "100.00",
            unit: "un",
            image: null,
            images: [],
            details: null,
            stock: "5",
            available: true,
          },
        ],
        page: { next_cursor: null, has_more: false, limit: 100 },
      })
      .mockResolvedValueOnce({ id: "order-1" });
    const { getPublicProductsByBusinessId } = await import("@/actions/catalog");
    const { createPublicOrder } = await import("@/actions/public-orders");

    const products = await getPublicProductsByBusinessId("business-1", "demo");
    expect(products[0]).toMatchObject({ id: "product-1", salePrice: 100 });

    const order = await createPublicOrder({
      businessId: "business-1",
      businessSlug: "demo",
      client: { dni: "12345678", name: "Customer", phone: "123" },
      items: [
        {
          productId: "product-1",
          price: 100,
          quantity: 1,
          subTotal: 100,
        },
      ],
      total: 100,
    });
    expect(order).toEqual({ success: true, orderId: "order-1" });
  });

  it("maps unpaid orders for printing", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "order-1",
      date: "2026-12-01T00:00:00Z",
      total: "100.00",
      status: "pendiente",
      paid_status: "inpago",
      discount_percentage: "0",
      discount_amount: "0.00",
      seller: "admin@example.com",
      client_name: "Customer",
      notes: null,
      items: [
        {
          id: "item-1",
          product_id: "product-1",
          code: "P1",
          description: "Product",
          price: "100.00",
          quantity: "1",
          sub_total: "100.00",
        },
      ],
    });
    const { getOrderForPrint } = await import("@/actions/orders");

    const result = await getOrderForPrint("order-1");
    expect(result.data).toMatchObject({
      id: "order-1",
      total: 100,
      client: { name: "Customer" },
      items: [{ productId: "product-1", price: 100 }],
    });
  });
});
