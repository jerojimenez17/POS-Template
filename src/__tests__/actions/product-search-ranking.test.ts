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

describe("getProductsPaginated API search contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("preserves API ordering for search results", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      apiPage(
        [
          apiProduct({ id: "exact", description: "Producto acido" }),
          apiProduct({ id: "prefix", description: "Acido citrico" }),
        ],
        2,
      ),
    );

    const result = await getProductsPaginated({ search: "acido", pageSize: 10 });

    expect(result.products.map((item) => item.id)).toEqual(["exact", "prefix"]);
    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("search=acido");
    expect(url).toContain("page_size=10");
  });

  it("keeps exactCode and codeOnly flags in the API query", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsPaginated({
      search: "ACIDO",
      exactCode: true,
      codeOnly: true,
    });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("exact_code=true");
    expect(url).toContain("code_only=true");
  });

  it("keeps category, brand and unit filters in the API query", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 0));

    await getProductsPaginated({
      search: "acido",
      categoryId: "category-1",
      brandId: "brand-1",
      unit: "kg",
    });

    const url = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain("category_id=category-1");
    expect(url).toContain("brand_id=brand-1");
    expect(url).toContain("unit=kg");
  });

  it("returns the API total and page metadata", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiPage([], 4));

    const result = await getProductsPaginated({ page: 2, pageSize: 2 });

    expect(result.total).toBe(4);
    expect(result.page).toBe(2);
    expect(result.totalPages).toBe(2);
  });
});
