import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductStockMode } from "@prisma/client";
import { applyProductStockChanges } from "@/lib/server/stock-scope";
import { bulkUpdateStock } from "@/lib/batch-utils";

vi.mock("@/lib/batch-utils", () => ({ bulkUpdateStock: vi.fn() }));

describe("product stock scopes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps shared products on the legacy bulk stock path", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      product: {
        findMany: vi.fn().mockResolvedValue([
          { id: "product-a", amount: 10, stockMode: ProductStockMode.SHARED },
        ]),
      },
      branchProductStock: { findUnique: vi.fn(), upsert: vi.fn() },
    };

    await applyProductStockChanges(tx as never, "business-a", [
      { productId: "product-a", branchId: "branch-a", change: -2 },
    ], false);

    expect(bulkUpdateStock).toHaveBeenCalledWith(tx, [{ id: "product-a", change: -2 }]);
    expect(tx.branchProductStock.upsert).not.toHaveBeenCalled();
  });

  it("aggregates repeated branch lines and keeps the Business total equal to branch stock", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      product: {
        findMany: vi.fn().mockResolvedValue([
          { id: "product-a", amount: 10, stockMode: ProductStockMode.BY_BRANCH },
        ]),
        update: vi.fn().mockResolvedValue({}),
      },
      branchProductStock: {
        findUnique: vi.fn().mockResolvedValue({ quantity: 6 }),
        upsert: vi.fn().mockResolvedValue({}),
      },
    };

    await applyProductStockChanges(tx as never, "business-a", [
      { productId: "product-a", branchId: "branch-a", change: -2 },
      { productId: "product-a", branchId: "branch-a", change: -3 },
    ], false);

    expect(tx.branchProductStock.upsert).toHaveBeenCalledWith({
      where: { branchId_productId: { branchId: "branch-a", productId: "product-a" } },
      update: { quantity: 1 },
      create: { branchId: "branch-a", productId: "product-a", quantity: 1 },
    });
    expect(tx.product.update).toHaveBeenCalledWith({
      where: { id: "product-a", businessId: "business-a" },
      data: { amount: { increment: -5 }, last_update: expect.any(Date) },
    });
    expect(bulkUpdateStock).not.toHaveBeenCalled();
  });

  it("rejects insufficient branch stock without changing either balance", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      product: {
        findMany: vi.fn().mockResolvedValue([
          { id: "product-a", amount: 10, stockMode: ProductStockMode.BY_BRANCH },
        ]),
        update: vi.fn(),
      },
      branchProductStock: {
        findUnique: vi.fn().mockResolvedValue({ quantity: 1 }),
        upsert: vi.fn(),
      },
    };

    await expect(applyProductStockChanges(tx as never, "business-a", [
      { productId: "product-a", branchId: "branch-a", change: -2 },
    ], false)).rejects.toThrow("Stock insuficiente en la sucursal");
    expect(tx.branchProductStock.upsert).not.toHaveBeenCalled();
    expect(tx.product.update).not.toHaveBeenCalled();
  });

  it("requires a branch for products tracked by branch", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "product-a" }]),
      product: {
        findMany: vi.fn().mockResolvedValue([
          { id: "product-a", amount: 10, stockMode: ProductStockMode.BY_BRANCH },
        ]),
      },
      branchProductStock: { findUnique: vi.fn(), upsert: vi.fn() },
    };

    await expect(applyProductStockChanges(tx as never, "business-a", [
      { productId: "product-a", change: -1 },
    ], false)).rejects.toThrow("requiere una única sucursal");
  });
});
