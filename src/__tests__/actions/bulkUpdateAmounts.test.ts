import { beforeEach, describe, expect, it, vi } from "vitest";
import { bulkUpdateAmounts } from "@/actions/stock";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  ApiRequestError: class ApiRequestError extends Error {
    status = 500;
    code = "API_ERROR";
  },
}));

vi.mock("../../../auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1", businessId: "business-123" } }),
}));

vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn() },
}));

function product(id: string, amount: number) {
  return { id, price: "1", sale_price: "1", amount: String(amount) };
}

function seed(rows: ReturnType<typeof product>[]) {
  return { data: rows, page: { total: rows.length } };
}

describe("bulkUpdateAmounts Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mode 'set' sends absolute amounts", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(seed([product("product-1", 100)]))
      .mockResolvedValueOnce({ updated: 1 });

    const result = await bulkUpdateAmounts(["product-1"], 50, "set");

    expect(result.success).toBe(true);
    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[1][1].json).toEqual({
      items: [{ product_id: "product-1", amount: 50 }],
    });
  });

  it("mode 'add' computes the next absolute amount", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(seed([product("product-1", 100)]))
      .mockResolvedValueOnce({ updated: 1 });

    await bulkUpdateAmounts(["product-1"], 25, "add");

    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[1][1].json).toEqual({
      items: [{ product_id: "product-1", amount: 125 }],
    });
  });

  it("mode 'subtract' computes the next absolute amount", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(seed([product("product-1", 100)]))
      .mockResolvedValueOnce({ updated: 1 });

    await bulkUpdateAmounts(["product-1"], 20, "subtract");

    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[1][1].json).toEqual({
      items: [{ product_id: "product-1", amount: 80 }],
    });
  });

  it("updates multiple products in one API request", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(
        seed([product("product-1", 100), product("product-2", 50)]),
      )
      .mockResolvedValueOnce({ updated: 2 });

    const result = await bulkUpdateAmounts(
      ["product-1", "product-2"],
      10,
      "add",
    );

    expect(result.success).toBe(true);
    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[1][1].json.items).toEqual([
      { product_id: "product-1", amount: 110 },
      { product_id: "product-2", amount: 60 },
    ]);
  });

  it("blocks a batch that would drive stock below zero before calling the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      seed([product("product-1", 5)]),
    );

    const result = await bulkUpdateAmounts(["product-1"], 20, "subtract");

    expect(result.success).toBe(false);
    expect(result.error).toBe("Stock insuficiente");
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("returns an error for an empty product list", async () => {
    const result = await bulkUpdateAmounts([], 50, "set");

    expect(result.success).toBe(false);
    expect(result.error).toBe("No se seleccionaron productos");
  });

  it("returns an error for a negative amountChange", async () => {
    const result = await bulkUpdateAmounts(["product-1"], -10, "set");

    expect(result.success).toBe(false);
    expect(result.error).toBe("Cantidad inválida");
  });

  it("revalidates stock after a successful update", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const { revalidateTag } = await import("next/cache");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(seed([product("product-1", 100)]))
      .mockResolvedValueOnce({ updated: 1 });

    await bulkUpdateAmounts(["product-1"], 50, "set");

    expect(revalidateTag).toHaveBeenCalled();
  });
});
