import { beforeEach, describe, expect, it, vi } from "vitest";
import { previewProductsBulk } from "@/actions/stock";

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

describe("Excel bulk preview API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends the pricing formula and metadata options", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      items: [
        {
          row_index: 0,
          action: "UPDATE",
          code: "001",
          description: "Test Product",
        },
      ],
      create_count: 0,
      update_count: 1,
      ignore_count: 0,
    });

    const result = await previewProductsBulk(
      [{ code: "001", description: "Test Product", price: 1000 }],
      true,
      false,
      10,
      21,
      30,
      "supplier-1",
      false,
    );

    expect(result.preview?.updatedCount).toBe(1);
    expect(result.preview?.items[0].status).toBe("update");
    const call = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toBe("/products/bulk/preview");
    expect(call[1].json).toMatchObject({
      update_existing: true,
      update_only: false,
      metadata_only: false,
      supplier_id: "supplier-1",
      discount: 10,
      iva: 21,
      gain: 30,
    });
    expect(call[1].json.rows[0]).toMatchObject({
      code: "001",
      description: "Test Product",
      price: 1000,
    });
  });

  it("maps metadata-only preview statuses", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      items: [
        {
          row_index: 0,
          action: "IGNORE",
          code: "001",
          description: "Test Product",
        },
      ],
      create_count: 0,
      update_count: 0,
      ignore_count: 1,
    });

    const result = await previewProductsBulk(
      [{ code: "001", description: "Test Product", price: 1000 }],
      true,
      false,
      undefined,
      undefined,
      undefined,
      undefined,
      true,
    );

    expect(result.preview?.ignoredCount).toBe(1);
    expect(result.preview?.items[0].status).toBe("ignore");
    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json.metadata_only).toBe(
      true,
    );
  });
});
