import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getBranchProductPriceAction,
  resetBranchProductPriceAction,
  setBranchProductPriceAction,
} from "@/actions/branches";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { resolveBranchScope } from "@/lib/server/branch-context";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  resolveBranchScope: vi.fn(),
  userFindFirst: vi.fn(),
  userUpdate: vi.fn(),
  featureFindUnique: vi.fn(),
  productFindFirst: vi.fn(),
  productUpdate: vi.fn(),
  priceFindUnique: vi.fn(),
  priceUpsert: vi.fn(),
  priceDeleteMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/server/branch-context", () => ({ resolveBranchScope: mocks.resolveBranchScope }));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.transaction,
    user: { findFirst: mocks.userFindFirst, update: mocks.userUpdate },
    businessFeatures: { findUnique: mocks.featureFindUnique },
    product: { findFirst: mocks.productFindFirst, update: mocks.productUpdate },
    branchProductPrice: {
      findUnique: mocks.priceFindUnique,
      upsert: mocks.priceUpsert,
      deleteMany: mocks.priceDeleteMany,
    },
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("branch product price overrides", () => {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
    user: { findFirst: mocks.userFindFirst, update: mocks.userUpdate },
    businessFeatures: { findUnique: mocks.featureFindUnique },
    product: { findFirst: mocks.productFindFirst, update: mocks.productUpdate },
    branch: { findFirst: vi.fn() },
    branchProductPrice: { upsert: mocks.priceUpsert, deleteMany: mocks.priceDeleteMany },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "admin-a", businessId: "business-a", role: "ADMIN" } });
    mocks.resolveBranchScope.mockResolvedValue({
      featureEnabled: true,
      scope: "branch",
      branchId: "branch-a",
      branchName: "Centro",
    });
    mocks.userFindFirst.mockResolvedValue({
      role: "ADMIN",
      selectedBranchId: "branch-a",
      selectedBranch: { id: "branch-a", name: "Centro", businessId: "business-a", isActive: true },
    });
    mocks.featureFindUnique.mockResolvedValue({ hasBranches: true });
    mocks.productFindFirst.mockResolvedValue({ id: "product-a", salePrice: 100 });
    mocks.priceFindUnique.mockResolvedValue({ salePrice: 125 });
    mocks.priceUpsert.mockResolvedValue({});
    mocks.priceDeleteMany.mockResolvedValue({ count: 1 });
    mocks.transaction.mockImplementation((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx));
  });

  it("returns the selected branch override while retaining the global fallback", async () => {
    const result = await getBranchProductPriceAction("product-a");

    expect(result).toMatchObject({
      success: true,
      data: {
        branchId: "branch-a",
        globalSalePrice: 100,
        overrideSalePrice: 125,
        effectiveSalePrice: 125,
      },
    });
  });

  it("upserts only the selected branch override", async () => {
    const result = await setBranchProductPriceAction({ productId: "product-a", branchId: "branch-a", salePrice: 130 });

    expect(result).toEqual({ success: true, branchName: "Centro" });
    expect(mocks.priceUpsert).toHaveBeenCalledWith({
      where: { branchId_productId: { branchId: "branch-a", productId: "product-a" } },
      update: { salePrice: 130 },
      create: { branchId: "branch-a", productId: "product-a", salePrice: 130 },
    });
    expect(mocks.productUpdate).not.toHaveBeenCalled();
  });

  it("resets only the selected branch to inherit the current global salePrice", async () => {
    const result = await resetBranchProductPriceAction({ productId: "product-a", branchId: "branch-a" });

    expect(result).toEqual({ success: true, branchName: "Centro" });
    expect(mocks.priceDeleteMany).toHaveBeenCalledWith({
      where: { branchId: "branch-a", productId: "product-a" },
    });
    expect(mocks.productUpdate).not.toHaveBeenCalled();
  });
});
