import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductStockMode } from "@prisma/client";
import { getPosProductsBySearch } from "@/actions/stock";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { resolveBranchScope } from "@/lib/server/branch-context";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/server/branch-context", () => ({ resolveBranchScope: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    product: { findMany: vi.fn() },
    branchProductPrice: { findMany: vi.fn() },
    branchProductStock: { findMany: vi.fn() },
  },
}));
vi.mock("@/firebase/config", () => ({ storage: {} }));
vi.mock("firebase/storage", () => ({
  ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn(), deleteObject: vi.fn(),
}));
vi.mock("@/lib/pusher-server", () => ({ pusherServer: { trigger: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

describe("POS catalog branch projection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: { id: "admin-a", businessId: "business-a", role: "ADMIN" } } as never);
    vi.mocked(db.product.findMany).mockResolvedValue([
      { id: "branch-product", salePrice: 100, amount: 10, stockMode: ProductStockMode.BY_BRANCH },
      { id: "shared-product", salePrice: 200, amount: 20, stockMode: ProductStockMode.SHARED },
    ] as never);
    vi.mocked(db.branchProductPrice.findMany).mockResolvedValue([
      { productId: "branch-product", salePrice: 125 },
    ] as never);
    vi.mocked(db.branchProductStock.findMany).mockResolvedValue([
      { productId: "branch-product", quantity: 3 },
    ] as never);
  });

  it("projects the selected branch price and quantity while keeping shared products global", async () => {
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "branch",
      branchId: "branch-a",
      branchName: "Centro",
    });

    const result = await getPosProductsBySearch("ab");

    expect(result).toEqual([
      expect.objectContaining({ id: "branch-product", salePrice: 125, amount: 3 }),
      expect.objectContaining({ id: "shared-product", salePrice: 200, amount: 20 }),
    ]);
    expect(db.branchProductPrice.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ branchId: "branch-a" }) }));
    expect(db.branchProductStock.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ branchId: "branch-a" }) }));
  });

  it("does not return a transactional POS catalog for the all-branches context", async () => {
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "all",
      branchId: null,
      branchName: null,
    });

    const result = await getPosProductsBySearch("ab");

    expect(result).toEqual([]);
    expect(db.product.findMany).not.toHaveBeenCalled();
  });

  it("preserves the legacy Product amount and salePrice when branches are off", async () => {
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: false,
      scope: "legacy",
      branchId: null,
      branchName: null,
    });

    const result = await getPosProductsBySearch("ab");

    expect(result[0]).toMatchObject({ id: "branch-product", salePrice: 100, amount: 10 });
    expect(db.branchProductPrice.findMany).not.toHaveBeenCalled();
    expect(db.branchProductStock.findMany).not.toHaveBeenCalled();
  });
});
