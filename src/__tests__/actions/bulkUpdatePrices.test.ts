import { beforeEach, describe, expect, it, vi } from "vitest";
import { bulkUpdatePrices } from "@/actions/stock";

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

function product(id: string, price: number, salePrice: number) {
  return { id, price: String(price), sale_price: String(salePrice), amount: "1" };
}

describe("bulkUpdatePrices Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates selected products with a 10% increase", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        data: [product("product-1", 60, 100), product("product-2", 120, 200)],
        page: { total: 2 },
      })
      .mockResolvedValueOnce({ updated: 2 });

    const result = await bulkUpdatePrices(["product-1", "product-2"], 10);

    expect(result.success).toBe(true);
    const bulkCall = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[1];
    expect(bulkCall[0]).toBe("/products/bulk/prices");
    expect(bulkCall[1].json.items).toEqual([
      { product_id: "product-1", price: 60, gain: expect.closeTo(83.3333, 3) },
      { product_id: "product-2", price: 120, gain: expect.closeTo(83.3333, 3) },
    ]);
  });

  it("recalculates gain from the new sale price", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ data: [product("product-1", 60, 100)], page: {} })
      .mockResolvedValueOnce({ updated: 1 });

    await bulkUpdatePrices(["product-1"], 25);

    const items = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[1][1].json.items;
    expect(items[0].price).toBe(60);
    expect(items[0].gain).toBeCloseTo(108.3333, 3);
  });

  it("returns an error for an empty product list", async () => {
    const result = await bulkUpdatePrices([], 10);

    expect(result.success).toBe(false);
    expect(result.error).toBe("No se seleccionaron productos");
  });

  it("returns an error for an invalid percentage", async () => {
    expect((await bulkUpdatePrices(["product-1"], -5)).error).toBe(
      "Porcentaje inválido",
    );
    expect((await bulkUpdatePrices(["product-1"], 150)).error).toBe(
      "Porcentaje inválido",
    );
  });

  it("returns an API error message when the request fails", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("API error"));

    const result = await bulkUpdatePrices(["product-1"], 10);

    expect(result.success).toBe(false);
    expect(result.error).toBe("Error al actualizar precios");
    consoleSpy.mockRestore();
  });

  it("revalidates stock after a successful update", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const { revalidateTag } = await import("next/cache");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ data: [product("product-1", 60, 100)], page: {} })
      .mockResolvedValueOnce({ updated: 1 });

    await bulkUpdatePrices(["product-1"], 10);

    expect(revalidateTag).toHaveBeenCalled();
  });
});
