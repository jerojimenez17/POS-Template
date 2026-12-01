import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProductsBulk, previewProductsBulk } from "../src/actions/stock";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("../src/lib/auth-gates", () => ({
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("../src/lib/pusher-server", () => ({
  pusherServer: { trigger: vi.fn().mockResolvedValue({}) },
}));

vi.mock("../auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1", businessId: "business-123" } }),
}));

vi.mock("../src/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  ApiRequestError: class ApiRequestError extends Error {
    status = 500;
    code = "API_ERROR";
  },
}));

const input = [
  {
    code: "PROD001",
    description: "Producto de prueba",
    price: 100,
  },
];

const supplier = {
  id: "supplier-1",
  name: "Acme",
  email: null,
  phone: null,
  discount: "0",
  iva: "0",
  gain: "0",
};

function mockImport(created: number, updated = 0, ignored = 0) {
  return { created, updated, ignored };
}

describe("createProductsBulk API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends rows and update options to the API", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockImport(1));

    const result = await createProductsBulk(input, true);

    expect(result.success).toContain("1");
    const call = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toBe("/products/bulk");
    expect(call[1].json).toMatchObject({
      update_existing: true,
      update_only: false,
      metadata_only: false,
      rows: [{ code: "PROD001", description: "Producto de prueba", price: 100 }],
    });
  });

  it("preserves updateExisting=false", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockImport(0, 0, 1));

    await createProductsBulk(input, false);

    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json.update_existing).toBe(
      false,
    );
  });

  it("omits undefined amount and sends explicit amounts", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockImport(2));

    await createProductsBulk([
      { code: "A", description: "Sin stock", price: 10 },
      { code: "B", description: "Con stock", price: 20, amount: 50 },
    ]);

    const rows = (apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json.rows;
    expect(rows[0].amount).toBeUndefined();
    expect(rows[1]).toMatchObject({ amount: 50 });
  });

  it("sends discount, IVA and gain options", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockImport(1));

    await createProductsBulk(input, true, false, 10, 21, 30);

    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json).toMatchObject({
      discount: 10,
      iva: 21,
      gain: 30,
    });
  });

  it("connects the supplier and updates its formula after import", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation(
      async (url: string, init?: { method?: string }) => {
        if (url === "/suppliers") return [supplier];
        if (url === "/suppliers/supplier-1" && init?.method === "PATCH") {
          return supplier;
        }
        return mockImport(1);
      },
    );

    await createProductsBulk(input, true, false, 10, 21, 30, "supplier-1");

    const importCall = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => url === "/products/bulk",
    );
    expect(importCall?.[1].json.supplier_id).toBe("supplier-1");
    const patchCall = (apiFetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url, init]) => url === "/suppliers/supplier-1" && init?.method === "PATCH",
    );
    expect(patchCall?.[1].json).toMatchObject({
      name: "Acme",
      discount: 10,
      iva: 21,
      gain: 30,
    });
  });

  it("does not create products when updateOnly is true", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockImport(0, 0, 1));

    await createProductsBulk(input, true, true);

    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json.update_only).toBe(
      true,
    );
  });
});

describe("previewProductsBulk API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps API statuses back onto the original Excel rows", async () => {
    const { apiFetch } = await import("../src/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      items: [
        {
          row_index: 0,
          action: "IGNORE",
          code: "PROD001",
          description: "Producto de prueba",
        },
      ],
      create_count: 0,
      update_count: 0,
      ignore_count: 1,
    });

    const result = await previewProductsBulk(input, true, true);

    expect(result.preview?.ignoredCount).toBe(1);
    expect(result.preview?.items[0]).toMatchObject({
      code: "PROD001",
      price: 100,
      status: "ignore",
    });
    expect((apiFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].json.update_only).toBe(
      true,
    );
  });
});
