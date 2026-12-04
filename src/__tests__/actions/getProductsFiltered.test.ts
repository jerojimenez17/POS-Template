import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFilteredProductIds, getProductsFiltered } from "@/actions/stock";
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

describe("getProductsFiltered Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the complete mapped array used by ProductSearchBar", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      apiPage([apiProduct({ description: "Manzana Roja" })], 1),
    );

    const result = await getProductsFiltered({
      search: "Manzana",
      supplierId: "supplier-1",
    });

    expect(result).toHaveLength(1);
    expect(result[0].description).toBe("Manzana Roja");
    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("search=Manzana");
    expect(url).toContain("supplier_id=supplier-1");
    expect(url).toContain("page=1");
    expect(url).toContain("page_size=100");
  });

  it("sends every supported filter", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsFiltered({
      search: "Product",
      categoryId: "category-1",
      brandId: "brand-1",
      unit: "kg",
      supplierId: "supplier-1",
    });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("category_id=category-1");
    expect(url).toContain("brand_id=brand-1");
    expect(url).toContain("unit=kg");
    expect(url).toContain("supplier_id=supplier-1");
  });

  it("adds recently_modified when requested", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsFiltered({ recentlyModified: true });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("recently_modified=true");
  });

  it("paginates through all API pages", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(apiPage([apiProduct({ id: "p1" })], 2))
      .mockResolvedValueOnce(apiPage([apiProduct({ id: "p2" })], 2));

    const result = await getProductsFiltered({});

    expect(result.map((item) => item.id)).toEqual(["p1", "p2"]);
    expect(apiFetch).toHaveBeenCalledTimes(2);
  });

  it("returns ids without loading full products", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      apiPage([apiProduct({ id: "product-1" })], 1),
    );

    expect(await getFilteredProductIds({})).toEqual(["product-1"]);
  });

  it("returns an empty array without calling the API when unauthenticated", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const authModule = await import("../../../auth");
    (authModule.auth as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);

    expect(await getProductsFiltered({ search: "secret" })).toEqual([]);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("returns an empty array and logs API failures", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("API error");
    (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(error);

    expect(await getProductsFiltered({ search: "Manzana" })).toEqual([]);
    expect(consoleSpy).toHaveBeenCalledWith(
      "Error fetching filtered products:",
      error,
    );
    consoleSpy.mockRestore();
  });
});
