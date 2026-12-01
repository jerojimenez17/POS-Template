import { beforeEach, describe, expect, it, vi } from "vitest";
import { newProduct } from "@/components/actions/newProduct";
import { updateProduct } from "@/actions/stock";
import { apiProduct } from "@/__tests__/helpers/api-product";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  ApiRequestError: class ApiRequestError extends Error {
    status = 500;
    code = "API_ERROR";
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/lib/daily-limits", () => ({
  getDailyUsage: vi.fn().mockResolvedValue({ productsCreated: 0 }),
  checkDailyLimit: vi.fn().mockResolvedValue({ allowed: true, limit: 999999 }),
  incrementDailyUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn().mockResolvedValue({}) },
}));

vi.mock("../../../auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1", businessId: "business-123" } }),
}));

function payload(overrides: Record<string, unknown> = {}) {
  return {
    id: "",
    code: "IMG-001",
    description: "Multi-image product",
    price: 100,
    gain: 20,
    amount: 10,
    unit: "Unidad",
    brand: "",
    category: "",
    subCategory: "",
    supplier: "",
    image: "",
    imageName: "",
    client_bonus: 0,
    salePrice: 120,
    catalog: true,
    details: "",
    ...overrides,
  };
}

describe("newProduct multi-image support", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends image_urls to the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    const result = await newProduct({
      ...payload(),
      imageUrls: [
        "https://firebase.com/photo1.jpg",
        "https://firebase.com/photo2.jpg",
      ],
    });

    expect(result).toEqual({ success: "Producto cargado con éxito" });
    const call = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url, init]) => url === "/products" && init?.method === "POST",
    );
    expect(call?.[1].json).toMatchObject({
      image_urls: [
        "https://firebase.com/photo1.jpg",
        "https://firebase.com/photo2.jpg",
      ],
    });
  });

  it("sends an empty image_urls array when there are no images", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    await newProduct({ ...payload(), imageUrls: [] });

    const call = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url, init]) => url === "/products" && init?.method === "POST",
    );
    expect(call?.[1].json).toMatchObject({ image_urls: [] });
  });

  it("preserves the legacy image fields", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    await newProduct({
      ...payload(),
      image: "https://legacy.com/img.jpg",
      imageName: "legacy.jpg",
    });

    const call = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url, init]) => url === "/products" && init?.method === "POST",
    );
    expect(call?.[1].json).toMatchObject({
      image: "https://legacy.com/img.jpg",
      image_name: "legacy.jpg",
    });
  });
});

describe("updateProduct multi-image support", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends images_to_delete to the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    await updateProduct("product-1", {
      imagesToDelete: ["img-id-1", "img-id-2"],
    });

    expect(apiFetch).toHaveBeenCalledWith("/products/product-1", {
      method: "PATCH",
      json: { images_to_delete: ["img-id-1", "img-id-2"] },
    });
  });

  it("sends image_urls to the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    await updateProduct("product-1", {
      imageUrls: ["https://firebase.com/new1.jpg"],
    });

    expect(apiFetch).toHaveBeenCalledWith("/products/product-1", {
      method: "PATCH",
      json: { image_urls: ["https://firebase.com/new1.jpg"] },
    });
  });

  it("sends both image mutations in the same request", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiProduct());

    await updateProduct("product-1", {
      imageUrls: ["https://firebase.com/new1.jpg"],
      imagesToDelete: ["old-img-id"],
    });

    expect(apiFetch).toHaveBeenCalledWith("/products/product-1", {
      method: "PATCH",
      json: {
        image_urls: ["https://firebase.com/new1.jpg"],
        images_to_delete: ["old-img-id"],
      },
    });
  });
});
