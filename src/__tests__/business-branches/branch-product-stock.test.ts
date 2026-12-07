import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductStockMode } from "@prisma/client";
import { configureProductStockModeAction, adjustBranchProductStockAction } from "@/actions/branches";
import { auth } from "@/auth";
import { db } from "@/lib/db";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: vi.fn(),
    user: { findFirst: vi.fn() },
    businessFeatures: { findUnique: vi.fn() },
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("optional per-product branch stock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-a", businessId: "business-a", role: "ADMIN" },
    } as never);
    vi.mocked(db.user.findFirst).mockResolvedValue({ role: "ADMIN" } as never);
    vi.mocked(db.businessFeatures.findUnique).mockResolvedValue({ hasBranches: true } as never);
  });

  it("converts SHARED to BY_BRANCH without changing the Business total", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      user: { findFirst: vi.fn().mockResolvedValue({ role: "ADMIN" }) },
      businessFeatures: { findUnique: vi.fn().mockResolvedValue({ hasBranches: true }) },
      product: {
        findFirst: vi.fn().mockResolvedValue({ id: "product-a", amount: 10, stockMode: ProductStockMode.SHARED }),
        update: vi.fn().mockResolvedValue({}),
      },
      branch: { findMany: vi.fn().mockResolvedValue([{ id: "branch-a" }, { id: "branch-b" }]) },
      branchProductStock: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await configureProductStockModeAction({
      productId: "product-a",
      stockMode: ProductStockMode.BY_BRANCH,
      allocations: [
        { branchId: "branch-a", quantity: 6 },
        { branchId: "branch-b", quantity: 4 },
      ],
    });

    expect(result).toEqual({
      success: true,
      data: { stockMode: ProductStockMode.BY_BRANCH, businessTotal: 10 },
    });
    expect(tx.branchProductStock.createMany).toHaveBeenCalledWith({
      data: [
        { branchId: "branch-a", productId: "product-a", quantity: 6 },
        { branchId: "branch-b", productId: "product-a", quantity: 4 },
      ],
    });
    expect(tx.product.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ stockMode: ProductStockMode.BY_BRANCH }),
    }));
    expect(tx.product.update.mock.calls[0]?.[0].data).not.toHaveProperty("amount");
  });

  it("refuses an allocation that duplicates or loses existing stock", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      user: { findFirst: vi.fn().mockResolvedValue({ role: "ADMIN" }) },
      businessFeatures: { findUnique: vi.fn().mockResolvedValue({ hasBranches: true }) },
      product: {
        findFirst: vi.fn().mockResolvedValue({ id: "product-a", amount: 10, stockMode: ProductStockMode.SHARED }),
        update: vi.fn(),
      },
      branch: { findMany: vi.fn().mockResolvedValue([{ id: "branch-a" }, { id: "branch-b" }]) },
      branchProductStock: { createMany: vi.fn() },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await configureProductStockModeAction({
      productId: "product-a",
      stockMode: ProductStockMode.BY_BRANCH,
      allocations: [
        { branchId: "branch-a", quantity: 10 },
        { branchId: "branch-b", quantity: 10 },
      ],
    });

    expect(result.success).toBe(false);
    expect(tx.branchProductStock.createMany).not.toHaveBeenCalled();
    expect(tx.product.update).not.toHaveBeenCalled();
  });

  it("adjusts one branch quantity and the Business total by the same delta", async () => {
    vi.mocked(db.user.findFirst).mockResolvedValue({ role: "ADMIN" } as never);
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      user: { findFirst: vi.fn().mockResolvedValue({
        role: "ADMIN",
        selectedBranchId: "branch-a",
        selectedBranch: { id: "branch-a", name: "Centro", businessId: "business-a", isActive: true },
      }) },
      businessFeatures: {
        findUnique: vi.fn().mockResolvedValue({ hasBranches: true, hasNegativeStock: false }),
      },
      product: {
        findFirst: vi.fn().mockResolvedValue({ id: "product-a", amount: 10, stockMode: ProductStockMode.BY_BRANCH }),
        update: vi.fn().mockResolvedValue({}),
      },
      branchProductStock: {
        findMany: vi.fn().mockResolvedValue([{ quantity: 4 }, { quantity: 6 }]),
        findUnique: vi.fn().mockResolvedValue({ quantity: 4 }),
        upsert: vi.fn().mockResolvedValue({}),
      },
      stockMovement: { create: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await adjustBranchProductStockAction({
      productId: "product-a",
      branchId: "branch-a",
      mode: "set",
      quantity: 7,
    });

    expect(result).toEqual({ success: true, data: { quantity: 7, businessTotal: 13 } });
    expect(tx.branchProductStock.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { branchId_productId: { branchId: "branch-a", productId: "product-a" } },
      update: { quantity: 7 },
    }));
    expect(tx.product.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ amount: { increment: 3 } }),
    }));
    expect(tx.stockMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ branchId: "branch-a", quantity: 3 }),
    }));
  });
});
