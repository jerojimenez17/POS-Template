import { beforeEach, describe, expect, it, vi } from "vitest";
import { processSaleAction } from "@/actions/sales/process";
import { auth } from "@/auth";
import { applyProductStockChanges } from "@/lib/server/stock-scope";

const mocks = vi.hoisted(() => ({
  applyProductStockChanges: vi.fn(),
  orderCreate: vi.fn(),
  stockMovementCreateMany: vi.fn(),
  cashboxSessionFindFirst: vi.fn(),
  userFindFirst: vi.fn(),
  branchFindFirst: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { $transaction: mocks.transaction } }));
vi.mock("@/lib/server/stock-scope", () => ({ applyProductStockChanges: mocks.applyProductStockChanges }));
vi.mock("@/lib/batch-utils", () => ({
  bulkUpdateStock: vi.fn(),
  processInBatches: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/pusher-server", () => ({ pusherServer: { trigger: vi.fn() } }));

describe("branch-aware POS sale", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-a", businessId: "business-a", role: "ADMIN" },
    } as never);
    vi.mocked(applyProductStockChanges).mockResolvedValue(undefined);
    mocks.orderCreate.mockResolvedValue({ id: "order-a" });
    mocks.stockMovementCreateMany.mockResolvedValue({ count: 1 });
    mocks.cashboxSessionFindFirst.mockResolvedValue({
      id: "session-a",
      cashboxId: "cashbox-a",
      branchId: "branch-a",
      cashbox: { branchId: "branch-a" },
    });
    mocks.userFindFirst.mockResolvedValue({
      role: "ADMIN",
      branchId: null,
      selectedBranchId: "branch-a",
    });
    mocks.branchFindFirst.mockResolvedValue({ id: "branch-a" });
    const tx = {
      businessFeatures: { findUnique: vi.fn().mockResolvedValue({ hasBranches: true, hasNegativeStock: false }) },
      cashboxSession: { findFirst: mocks.cashboxSessionFindFirst },
      user: { findFirst: mocks.userFindFirst },
      branch: { findFirst: mocks.branchFindFirst },
      order: { create: mocks.orderCreate },
      stockMovement: { createMany: mocks.stockMovementCreateMany },
      cashBox: { update: vi.fn() },
      cashMovement: { create: vi.fn() },
    };
    mocks.transaction.mockImplementation(async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx));
  });

  it("persists the session branch and routes its stock delta through the scoped stock helper", async () => {
    const result = await processSaleAction({
      total: 80,
      totalWithDiscount: 80,
      seller: "admin@example.com",
      paidMethod: "Tarjeta",
      discount: 0,
      twoMethods: false,
      IVACondition: "Consumidor Final",
      products: [{ id: "product-a", code: "SKU-A", description: "Producto A", price: 20, salePrice: 40, amount: 2 }],
    });

    expect(result).toEqual({ success: true, orderId: "order-a" });
    expect(mocks.orderCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ branchId: "branch-a", sellerId: "admin-a" }),
    }));
    expect(mocks.stockMovementCreateMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ branchId: "branch-a", productId: "product-a", quantity: -2 })],
    });
    expect(applyProductStockChanges).toHaveBeenCalledWith(
      expect.any(Object),
      "business-a",
      [{ productId: "product-a", change: -2, branchId: "branch-a" }],
      false,
    );
  });

  it("rejects if the open cashbox session no longer matches the persisted admin branch", async () => {
    mocks.userFindFirst.mockResolvedValue({ role: "ADMIN", branchId: null, selectedBranchId: "branch-b" });

    const result = await processSaleAction({
      total: 80,
      totalWithDiscount: 80,
      seller: "admin@example.com",
      paidMethod: "Tarjeta",
      discount: 0,
      twoMethods: false,
      IVACondition: "Consumidor Final",
      products: [{ id: "product-a", code: "SKU-A", description: "Producto A", price: 20, salePrice: 40, amount: 2 }],
    });

    expect(result).not.toEqual({ success: true, orderId: "order-a" });
    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(applyProductStockChanges).not.toHaveBeenCalled();
  });
});
