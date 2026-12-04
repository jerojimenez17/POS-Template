// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSupplierExcelColumnMapping,
  saveSupplierExcelColumnMapping,
} from "@/actions/stock";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  ApiRequestError: class ApiRequestError extends Error {
    status = 500;
    code = "API_ERROR";
  },
}));

interface SupplierExcelColumnMapping {
  code: string;
  description: string;
  price: string;
  amount: string | null;
  brand: string | null;
  category: string | null;
  subCategory: string | null;
  codebar: string | null;
  iva: string | null;
}

const VALID_MAPPING: SupplierExcelColumnMapping = {
  code: "A",
  description: "B",
  price: "C",
  amount: "D",
  brand: null,
  category: "F",
  subCategory: null,
  codebar: "H",
  iva: "I",
};

const SUPPLIER_ID = "supplier-owned";

describe("supplier Excel mapping server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the selected supplier's mapping through the API", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(VALID_MAPPING);

    const result = await getSupplierExcelColumnMapping(SUPPLIER_ID);

    expect(apiFetch).toHaveBeenCalledWith(
      `/suppliers/${SUPPLIER_ID}/excel-mapping`,
    );
    expect(result).toEqual({ mapping: VALID_MAPPING });
  });

  it("returns null when the API returns an empty mapping", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({});

    expect(await getSupplierExcelColumnMapping(SUPPLIER_ID)).toEqual({
      mapping: null,
    });
  });

  it("validates persisted JSON before returning a mapping", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...VALID_MAPPING,
      iva: "column-9",
    });

    const result = await getSupplierExcelColumnMapping(SUPPLIER_ID);

    expect(result.mapping).toBeUndefined();
    expect(result.error).toBeTruthy();
  });

  it("returns a user-facing error when the mapping read fails", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("API unavailable"),
    );

    const result = await getSupplierExcelColumnMapping(SUPPLIER_ID);

    expect(result.mapping).toBeUndefined();
    expect(result.error).toBeTruthy();
  });

  it("normalizes letters and empty optional fields before saving", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(VALID_MAPPING);

    const input = {
      ...VALID_MAPPING,
      code: " aa ",
      description: "b",
      price: " c ",
      brand: " ",
    };

    const result = await saveSupplierExcelColumnMapping(SUPPLIER_ID, input);

    expect(result.success).toBe(true);
    expect(apiFetch).toHaveBeenCalledWith(
      `/suppliers/${SUPPLIER_ID}/excel-mapping`,
      {
        method: "PUT",
        json: {
          mapping: {
            ...VALID_MAPPING,
            code: "AA",
            description: "B",
            price: "C",
            brand: null,
          },
        },
      },
    );
  });

  it.each([
    ["missing required code", { ...VALID_MAPPING, code: "" }],
    ["malformed column letters", { ...VALID_MAPPING, price: "A1" }],
    ["non-letter punctuation", { ...VALID_MAPPING, description: "AA!" }],
    ["malformed optional columns", { ...VALID_MAPPING, iva: "2" }],
    ["undefined optional columns", { ...VALID_MAPPING, brand: undefined }],
    ["unknown mapping keys", { ...VALID_MAPPING, surprise: "J" }],
  ])("rejects %s without calling the API", async (_case, invalidMapping) => {
    const { apiFetch } = await import("@/lib/api/client");

    const result = await saveSupplierExcelColumnMapping(
      SUPPLIER_ID,
      invalidMapping as never,
    );

    expect(result.success).not.toBe(true);
    expect(result.error).toBeTruthy();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("returns a user-facing error when persistence fails", async () => {
    const { apiFetch } = await import("@/lib/api/client");
    (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("API unavailable"),
    );

    const result = await saveSupplierExcelColumnMapping(
      SUPPLIER_ID,
      VALID_MAPPING,
    );

    expect(result.success).not.toBe(true);
    expect(result.error).toBeTruthy();
  });
});
