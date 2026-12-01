import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bulkUpdateAmounts,
  createProduct,
  deleteProduct,
  updateProduct,
  updateStockAmount,
} from "@/actions/stock";
import { apiProduct } from "@/__tests__/helpers/api-product";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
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

vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("../../../auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1", businessId: "business-123" } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("stock actions API contract", () => {
  it("createProduct sends the initial amount; the API owns the PURCHASE movement", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct({ amount: "5" }));

    const result = await createProduct({
      code: "P1",
      description: "Pd1",
      amount: 5,
      unit: "u",
      price: 0,
      gain: 0,
      salePrice: 0,
      client_bonus: 0,
      catalog: true,
    } as never);

    expect(result.success).toBe("Producto cargado");
    const call = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toBe("/products");
    expect(call[1].json).toMatchObject({ code: "P1", amount: 5 });
  });

  it("createProduct with amount=0 still sends an explicit zero", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct({ amount: "0" }));

    await createProduct({
      code: "P1",
      description: "Pd1",
      amount: 0,
      unit: "u",
      price: 0,
      gain: 0,
      salePrice: 0,
      client_bonus: 0,
      catalog: true,
    } as never);

    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json.amount).toBe(0);
  });

  it("updateProduct sends the new amount; the API owns the ADJUSTMENT movement", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct({ amount: "7" }));

    const result = await updateProduct("p-1", { amount: 7 });

    expect(result.success).toBe("Producto actualizado");
    expect(apiFetch).toHaveBeenCalledWith("/products/p-1", {
      method: "PATCH",
      json: { amount: 7 },
    });
  });

  it("bulkUpdateAmounts sends absolute amounts in one API request", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        data: [
          apiProduct({ id: "p-1", amount: "10" }),
          apiProduct({ id: "p-2", amount: "20" }),
        ],
        page: { total: 2 },
      })
      .mockResolvedValueOnce({ updated: 2 });

    const result = await bulkUpdateAmounts(["p-1", "p-2"], 5, "add");

    expect(result.success).toBe(true);
    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[1][1].json).toEqual({
      items: [
        { product_id: "p-1", amount: 15 },
        { product_id: "p-2", amount: 25 },
      ],
    });
  });

  it("deleteProduct delegates the final snapshot and deletion to the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

    const result = await deleteProduct("p-1");

    expect(result.success).toBe("Producto eliminado");
    expect(apiFetch).toHaveBeenCalledWith("/products/p-1", { method: "DELETE" });
  });

  it("updateStockAmount maps a negative-stock API error to the legacy message", async () => {
    const { apiFetch, ApiRequestError } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(
      new (ApiRequestError as new (status: number, code: string) => Error)(422, "UNPROCESSABLE"),
    );

    const result = await updateStockAmount("p-1", 100);

    expect(result.success).toBe(false);
    expect(result.error).toBe("Stock insuficiente");
  });
});
