import { beforeEach, describe, expect, it, vi } from "vitest";
import { getProductsPaginated } from "@/actions/stock";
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

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn() },
}));

describe("getProductsPaginated Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns mapped products with default pagination", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      apiPage([apiProduct()], 1),
    );

    const result = await getProductsPaginated({});

    expect(result.products).toHaveLength(1);
    expect(result.products[0].salePrice).toBe(100);
    expect(result.products[0].brand?.name).toBe("Brand A");
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(25);
    expect(result.totalPages).toBe(1);
    expect(apiFetch).toHaveBeenCalledWith("/products?page=1&page_size=25");
  });

  it("respects custom page and pageSize", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 50));

    const result = await getProductsPaginated({ page: 3, pageSize: 10 });

    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(10);
    expect(result.totalPages).toBe(5);
    expect(apiFetch).toHaveBeenCalledWith("/products?page=3&page_size=10");
  });

  it("sends category, brand, unit, search and exact flags to the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsPaginated({
      search: "Manzana",
      categoryId: "category-1",
      brandId: "brand-1",
      unit: "kg",
      codeOnly: true,
      exactCode: true,
      page: 2,
      pageSize: 10,
    });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("search=Manzana");
    expect(url).toContain("category_id=category-1");
    expect(url).toContain("brand_id=brand-1");
    expect(url).toContain("unit=kg");
    expect(url).toContain("code_only=true");
    expect(url).toContain("exact_code=true");
    expect(url).toContain("page=2");
    expect(url).toContain("page_size=10");
  });

  it("caps pageSize at 100", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsPaginated({ pageSize: 999 });

    expect(apiFetch).toHaveBeenCalledWith("/products?page=1&page_size=100");
  });

  it("enforces a minimum page of 1", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsPaginated({ page: 0 });

    expect(apiFetch).toHaveBeenCalledWith("/products?page=1&page_size=25");
  });

  it("returns an empty result without calling the API when unauthenticated", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const authModule = await import("../../../auth");
    (authModule.auth as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);

    const result = await getProductsPaginated({});

    expect(result.products).toEqual([]);
    expect(result.total).toBe(0);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("returns an empty result and logs API failures", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("API error");
    (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(error);

    const result = await getProductsPaginated({});

    expect(result.products).toEqual([]);
    expect(result.total).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Error fetching paginated products:", error);
    consoleSpy.mockRestore();
  });
});
