import { beforeEach, describe, expect, it, vi } from "vitest";
import { bulkUpdatePrices } from "@/actions/stock/bulk";
import { auth } from "@/auth";
import { db } from "@/lib/db";

vi.mock("@/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/db", () => ({
  db: {
    product: { findMany: vi.fn(), update: vi.fn() },
    branchProductPrice: { upsert: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("global catalog price updates", () => {
  const branchPriceModel = (db as unknown as {
    branchProductPrice: {
      upsert: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
  }).branchProductPrice;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: { id: "admin-a", businessId: "business-a" } } as never);
    vi.mocked(db.product.findMany).mockResolvedValue([
      { id: "product-a", salePrice: 100, price: 60 },
    ] as never);
    (db.product.update as unknown as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}));
    vi.mocked(db.$transaction).mockImplementation((async (operations: Promise<unknown>[]) =>
      Promise.all(operations)) as unknown as typeof db.$transaction);
  });

  it("updates only the shared base price and does not rewrite branch overrides", async () => {
    const result = await bulkUpdatePrices(["product-a"], 10);

    expect(result.success).toBe(true);
    expect(db.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "product-a" },
        data: expect.objectContaining({ salePrice: { multiply: 1.1 } }),
      }),
    );
    expect(branchPriceModel.upsert).not.toHaveBeenCalled();
    expect(branchPriceModel.updateMany).not.toHaveBeenCalled();
    expect(branchPriceModel.deleteMany).not.toHaveBeenCalled();
  });
});
