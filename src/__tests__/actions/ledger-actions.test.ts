// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError, apiFetch } from "@/lib/api/client";
import {
  addProductsToLedgerAction,
  createLedgerAccountAction,
  getLedgerAccountsAction,
} from "@/actions/ledger";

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

vi.mock("@/lib/auth-gates", () => ({
  requireFeature: vi.fn().mockResolvedValue({ success: true }),
}));

const page = (data: unknown[], meta: Record<string, unknown> = {}) => ({
  data,
  page: { next_cursor: null, has_more: false, limit: 100, ...meta },
});

const product = {
  id: "product-1",
  code: "P1",
  description: "Producto",
  price: 10,
  salePrice: 15,
  amount: 2,
};

describe("ledger server actions — API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a ledger order for an existing client by exact name", async () => {
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path.startsWith("/clients?search=")) {
        return page([{ id: "client-1", name: "Juan Pérez", email: null, cell_phone: null }]);
      }
      if (path === "/unpaid-orders") return { id: "order-9" };
      throw new Error(`Unexpected path ${path}`);
    });

    const result = await createLedgerAccountAction({
      clientName: " Juan Pérez ",
      clientEmail: "juan@example.com",
      clientPhone: "123",
      products: [product],
    });

    expect(result).toEqual({ success: true, orderId: "order-9" });
    expect(apiFetch).toHaveBeenCalledWith("/clients?search=Juan%20P%C3%A9rez&limit=100");
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders", {
      method: "POST",
      json: {
        client_id: "client-1",
        items: [{ product_id: "product-1", quantity: 2 }],
        seller: "seller@example.com",
      },
    });
  });

  it("creates the client first when the name does not exist", async () => {
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path.startsWith("/clients?search=")) return page([]);
      if (path === "/clients") {
        return { id: "client-new", name: "Nuevo", email: "n@example.com", cell_phone: null };
      }
      if (path === "/unpaid-orders") return { id: "order-10" };
      throw new Error(`Unexpected path ${path}`);
    });

    const result = await createLedgerAccountAction({
      clientName: "Nuevo",
      clientEmail: "n@example.com",
      products: [product],
    });

    expect(result).toEqual({ success: true, orderId: "order-10" });
    expect(apiFetch).toHaveBeenCalledWith("/clients", {
      method: "POST",
      json: { name: "Nuevo", email: "n@example.com", cell_phone: null },
    });
  });

  it("lists unpaid orders as legacy LedgerAccount rows", async () => {
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path === "/unpaid-orders?status=all&limit=100") {
        return page([
          {
            id: "order-1",
            date: "2026-12-01T10:00:00.000Z",
            total: "30.00",
            status: "confirmado",
            paid_status: "inpago",
            client_id: "client-1",
            client_name: "Juan Pérez",
            client_balance: "30.00",
            notes: null,
            items_count: 1,
          },
          {
            id: "order-paid",
            date: "2026-11-01T10:00:00.000Z",
            total: "10.00",
            status: "confirmado",
            paid_status: "pago",
            client_id: "client-1",
            client_name: "Juan Pérez",
            client_balance: "0.00",
            notes: null,
            items_count: 1,
          },
        ]);
      }
      if (path === "/unpaid-orders/order-1") {
        return {
          id: "order-1",
          date: "2026-12-01T10:00:00.000Z",
          total: "30.00",
          status: "confirmado",
          paid_status: "inpago",
          client_id: "client-1",
          client_name: "Juan Pérez",
          client_balance: "30.00",
          notes: null,
          items_count: 1,
          discount_percentage: "0.00",
          discount_amount: "0.00",
          seller: null,
          paid_amount: "0.00",
          remaining: "30.00",
          fiscal_pending: false,
          items: [
            {
              id: "item-1",
              product_id: "product-1",
              code: "P1",
              description: "Producto",
              price: "15.00",
              quantity: "2.000",
              sub_total: "30.00",
            },
          ],
          payments: [],
        };
      }
      if (path === "/clients/client-1") {
        return { id: "client-1", name: "Juan Pérez", email: "j@example.com", cell_phone: "555" };
      }
      if (path === "/products?ids=product-1&limit=100") {
        return page([{ id: "product-1", price: "10.00" }]);
      }
      throw new Error(`Unexpected path ${path}`);
    });

    const accounts = await getLedgerAccountsAction();

    expect(accounts).toEqual([
      {
        id: "order-1",
        clientName: "Juan Pérez",
        clientEmail: "j@example.com",
        clientPhone: "555",
        productsAccount: [
          {
            id: "product-1",
            code: "P1",
            description: "Producto",
            price: 10,
            salePrice: 15,
            amount: 2,
            date: new Date("2026-12-01T10:00:00.000Z"),
          },
        ],
        total: 30,
        date: new Date("2026-12-01T10:00:00.000Z"),
        last_update: new Date("2026-12-01T10:00:00.000Z"),
        status: "inpago",
      },
    ]);
  });

  it("adds products to an existing ledger order", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "order-1" });

    const result = await addProductsToLedgerAction("order-1", [product]);

    expect(result).toEqual({ success: true });
    expect(apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1/items", {
      method: "POST",
      json: { items: [{ product_id: "product-1", quantity: 2 }] },
    });
  });

  it("does not call the API for an empty product list", async () => {
    const result = await addProductsToLedgerAction("order-1", []);

    expect(result).toEqual({ success: true });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("surfaces API errors in the legacy { error } shape", async () => {
    vi.mocked(apiFetch).mockRejectedValue(
      new ApiRequestError(409, "UNPROCESSABLE", "La orden ya está pagada."),
    );

    const result = await addProductsToLedgerAction("order-1", [product]);

    expect(result).toEqual({ error: "La orden ya está pagada." });
  });
});
