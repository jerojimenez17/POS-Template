// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api/client";
import { createUnpaidOrder, getUnpaidOrders } from "@/actions/unpaid-orders";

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
      businessId: "business-123",
      name: "seller-1",
    },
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

const apiOrder = (notes: string | null) => ({
  id: "order-1",
  date: "2026-12-01T00:00:00.000Z",
  total: "300.00",
  status: "confirmado",
  paid_status: "inpago",
  client_id: "client-1",
  client_name: "Cliente Test",
  client_balance: "300.00",
  notes,
  items_count: 1,
  discount_percentage: "0.00",
  discount_amount: "0.00",
  seller: null,
  paid_amount: "0.00",
  remaining: "300.00",
  fiscal_pending: false,
  items: [],
  payments: [],
});

const baseInput = {
  clientId: "client-1",
  businessId: "business-123",
  items: [
    {
      productId: "product-1",
      code: "PROD001",
      description: "Producto Test",
      price: 150,
      quantity: 2,
      subTotal: 300,
    },
  ],
  total: 300,
};

describe("Account Notes Field — API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiFetch).mockResolvedValue(apiOrder(null));
  });

  describe("createUnpaidOrder — notes field", () => {
    it("AC-02: sends notes to POST /unpaid-orders when provided", async () => {
      await createUnpaidOrder({
        ...baseInput,
        notes: "Retiró Juan Pérez, DNI 12345678",
      });

      expect(apiFetch).toHaveBeenCalledWith(
        "/unpaid-orders",
        expect.objectContaining({
          method: "POST",
          json: expect.objectContaining({
            notes: "Retiró Juan Pérez, DNI 12345678",
          }),
        }),
      );
    });

    it("AC-07: sends notes: null when the field is omitted", async () => {
      const result = await createUnpaidOrder(baseInput);

      expect(result.success).toBe(true);
      expect(vi.mocked(apiFetch).mock.calls[0][1]?.json).toMatchObject({ notes: null });
    });

    it("AC-07: sends notes: null when notes is null", async () => {
      const result = await createUnpaidOrder({ ...baseInput, notes: null } as never);

      expect(result.success).toBe(true);
      expect(vi.mocked(apiFetch).mock.calls[0][1]?.json).toMatchObject({ notes: null });
    });

    it("AC-07: sends notes: null when notes is an empty string", async () => {
      const result = await createUnpaidOrder({ ...baseInput, notes: "" });

      expect(result.success).toBe(true);
      expect(vi.mocked(apiFetch).mock.calls[0][1]?.json).toMatchObject({ notes: null });
    });

    it("AC-06: maps the created order to the legacy camelCase shape", async () => {
      vi.mocked(apiFetch).mockResolvedValue(apiOrder("Retiró Juan Pérez"));

      const result = await createUnpaidOrder(baseInput);

      expect(result.success).toBe(true);
      expect(result.data).toMatchObject({
        id: "order-1",
        total: 300,
        paidStatus: "inpago",
        clientId: "client-1",
        client: { id: "client-1", name: "Cliente Test", balance: 300 },
        notes: "Retiró Juan Pérez",
      });
    });
  });

  describe("getUnpaidOrders — notes field", () => {
    it("AC-02: returns orders that include the notes field", async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        data: [
          { ...apiOrder("Retiró Juan Pérez, DNI 12345678"), id: "order-1" },
          { ...apiOrder(null), id: "order-2", client_id: "client-2", client_name: "Cliente 2" },
        ],
        page: { next_cursor: null, has_more: false, limit: 100 },
      });

      const result = await getUnpaidOrders({ businessId: "business-123" });

      expect(result.success).toBe(true);
      const orders = result.data as Array<{ id: string; notes: string | null }>;
      expect(orders).toHaveLength(2);
      expect(orders[0].notes).toBe("Retiró Juan Pérez, DNI 12345678");
      expect(orders[1].notes).toBeNull();
    });

    it("AC-06: keeps notes: null for orders without notes", async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        data: [apiOrder(null)],
        page: { next_cursor: null, has_more: false, limit: 100 },
      });

      const result = await getUnpaidOrders({ businessId: "business-123" });

      expect(result.success).toBe(true);
      const orders = result.data as Array<{ notes: string | null }>;
      expect(orders[0].notes).toBeNull();
    });
  });
});
