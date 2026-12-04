import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createProduct,
  getProductByCode,
  getProductsBySearch,
  getProductsFiltered,
  getProductsPaginated,
  updateProduct,
} from "@/actions/stock";
import { apiPage, apiProduct } from "@/__tests__/helpers/api-product";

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
  pusherServer: { trigger: vi.fn().mockResolvedValue({}) },
}));

const supplier = {
  id: "supplier-1",
  name: "Acme",
  email: null,
  phone: null,
  discount: "0",
  iva: "0",
  gain: "0",
};

describe("Product Codebar Feature Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("looks up code or codebar through the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      apiProduct({ code: "123", codebar: "9876543210" }),
    );

    const result = await getProductByCode("9876543210");

    expect(result?.codebar).toBe("9876543210");
    expect(apiFetch).toHaveBeenCalledWith("/products/lookup?code=9876543210");
  });

  it("searches codebar in getProductsBySearch", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsBySearch("9876", "supplier-1");

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("search=9876");
    expect(url).toContain("supplier_id=supplier-1");
    expect(url).toContain("page_size=20");
  });

  it("searches codebar in getProductsFiltered", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsFiltered({ search: "9876" });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("search=9876");
  });

  it("searches codebar in getProductsPaginated", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsPaginated({ search: "9876" });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("search=9876");
  });

  it("creates a product with codebar and supplier prefix", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) => {
      if (url === "/suppliers") return [supplier];
      return apiProduct({ code: "acm-123", codebar: "9876543210" });
    });

    const result = await createProduct({
      code: "123",
      codebar: "9876543210",
      description: "Producto",
      price: 10,
      gain: 20,
      amount: 5,
      unit: "unidades",
      supplierId: "supplier-1",
      catalog: true,
    } as never);

    expect(result.success).toBe("Producto cargado");
    const createCall = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url, init]) => url === "/products" && init?.method === "POST",
    );
    expect(createCall?.[1].json).toMatchObject({
      code: "acm-123",
      codebar: "9876543210",
      supplier_id: "supplier-1",
    });
  });

  it("updates a product with codebar", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    await updateProduct("product-1", {
      code: "123",
      codebar: "9876543210",
    });

    expect(apiFetch).toHaveBeenCalledWith("/products/product-1", {
      method: "PATCH",
      json: expect.objectContaining({
        code: "123",
        codebar: "9876543210",
      }),
    });
  });

  it("does not double-prefix when the supplier prefix already exists", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) => {
      if (url === "/suppliers") return [supplier];
      return apiProduct({ code: "acm-123" });
    });

    await createProduct({
      code: "acm-123",
      description: "Producto",
      price: 10,
      gain: 20,
      amount: 5,
      supplierId: "supplier-1",
      catalog: true,
    } as never);

    const createCall = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url, init]) => url === "/products" && init?.method === "POST",
    );
    expect(createCall?.[1].json).toMatchObject({ code: "acm-123" });
  });
});
