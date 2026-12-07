import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteOrderAction } from "@/actions/sales/update";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  resolveBranchScope: vi.fn(),
  applyProductStockChanges: vi.fn(),
  bulkUpdateStock: vi.fn(),
  orderFindFirst: vi.fn(),
  orderDelete: vi.fn(),
  productUpdate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({ db: { $transaction: mocks.transaction, order: { findFirst: mocks.orderFindFirst } } }));
vi.mock("@/lib/server/branch-context", () => ({ resolveBranchScope: mocks.resolveBranchScope }));
vi.mock("@/lib/server/stock-scope", () => ({ applyProductStockChanges: mocks.applyProductStockChanges }));
vi.mock("@/lib/batch-utils", () => ({
  bulkUpdateStock: mocks.bulkUpdateStock,
  processInBatches: vi.fn(),
}));
vi.mock("@/lib/pusher-server", () => ({ pusherServer: { trigger: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("sale deletion stock scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({
      user: { id: "admin-a", businessId: "business-a", role: "ADMIN", email: "admin@example.com" },
    });
    mocks.resolveBranchScope.mockResolvedValue({
      featureEnabled: true,
      scope: "branch",
      branchId: "branch-a",
      branchName: "Sucursal A",
    });
    mocks.applyProductStockChanges.mockResolvedValue(undefined);
    mocks.orderFindFirst.mockResolvedValue({
      id: "order-a",
      businessId: "business-a",
      branchId: "branch-a",
      items: [{ productId: "product-a", quantity: 2 }],
    });
    mocks.orderDelete.mockResolvedValue({ id: "order-a" });
    mocks.productUpdate.mockResolvedValue({});
    const tx = {
      order: { delete: mocks.orderDelete },
      product: { update: mocks.productUpdate },
      $executeRaw: vi.fn().mockResolvedValue(1),
    };
    mocks.transaction.mockImplementation(async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx));
  });

  it("restores inventory through the branch-aware helper before deleting the sale", async () => {
    const result = await deleteOrderAction("order-a");

    expect(result).toEqual({ success: true });
    expect(mocks.applyProductStockChanges).toHaveBeenCalledWith(
      expect.any(Object),
      "business-a",
      [{ productId: "product-a", change: 2, branchId: "branch-a" }],
      false,
    );
    expect(mocks.productUpdate).not.toHaveBeenCalled();
    expect(mocks.orderDelete).toHaveBeenCalledWith({ where: { id: "order-a" } });
  });

  it("refuses to delete branch sales while the admin is in the all-branches context", async () => {
    mocks.resolveBranchScope.mockResolvedValue({
      featureEnabled: true,
      scope: "all",
      branchId: null,
      branchName: null,
    });

    const result = await deleteOrderAction("order-a");

    expect(result).toHaveProperty("error");
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.applyProductStockChanges).not.toHaveBeenCalled();
  });

  it("keeps legacy sale deletion on shared stock when the feature is disabled", async () => {
    mocks.resolveBranchScope.mockResolvedValue({
      featureEnabled: false,
      scope: "legacy",
      branchId: null,
      branchName: null,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: "order-a",
      businessId: "business-a",
      branchId: null,
      items: [{ productId: "product-a", quantity: 2 }],
    });

    const result = await deleteOrderAction("order-a");

    expect(result).toEqual({ success: true });
    expect(mocks.applyProductStockChanges).toHaveBeenCalledWith(
      expect.any(Object),
      "business-a",
      [{ productId: "product-a", change: 2, branchId: null }],
      false,
    );
  });
});
