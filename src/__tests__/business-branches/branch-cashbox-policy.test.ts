import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCashbox, deleteCashbox, getCashboxes, updateCashbox } from "@/actions/cashbox";
import { assertWritePermission, requireFeature } from "@/lib/auth-gates";
import { resolveBranchScope } from "@/lib/server/branch-context";
import { auth } from "../../../auth";
import { db } from "@/lib/db";

const branchScopeMock = vi.hoisted(() => ({ resolve: vi.fn() }));

vi.mock("../../../auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn(),
  requireFeature: vi.fn(),
}));
vi.mock("@/lib/server/branch-context", () => ({ resolveBranchScope: branchScopeMock.resolve }));

vi.mock("@/lib/db", () => ({
  db: {
    cashBox: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    cashboxSession: { findMany: vi.fn() },
  },
}));

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("cashbox quota is scoped by branch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(assertWritePermission).mockResolvedValue({ success: true } as never);
    vi.mocked(requireFeature).mockResolvedValue({ success: false, error: "multi-cashbox disabled" } as never);
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-a", role: "ADMIN", businessId: "business-a", features: { hasBranches: true } },
    } as never);
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "branch",
      branchId: "branch-a",
      branchName: "Centro",
    });
    vi.mocked(db.cashBox.count).mockResolvedValue(0 as never);
    (db.cashBox.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "new-box" });
  });

  it("allows the first box in each branch while hasMultiCashbox is false", async () => {
    const first = await createCashbox("Main A");
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "branch",
      branchId: "branch-b",
      branchName: "Norte",
    });
    const second = await createCashbox("Main B");

    expect(first.success).toBe(true);
    expect(second.success).toBe(true);
    expect(db.cashBox.count).toHaveBeenNthCalledWith(1, {
      where: { businessId: "business-a", branchId: "branch-a" },
    });
    expect(db.cashBox.count).toHaveBeenNthCalledWith(2, {
      where: { businessId: "business-a", branchId: "branch-b" },
    });
    expect(requireFeature).not.toHaveBeenCalled();
    expect(db.cashBox.create).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({ businessId: "business-a", branchId: "branch-a" }),
    });
    expect(db.cashBox.create).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({ businessId: "business-a", branchId: "branch-b" }),
    });
  });

  it("rejects creation from the all-branches context", async () => {
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "all",
      branchId: null,
      branchName: null,
    });

    const result = await createCashbox("No branch");

    expect(result).toHaveProperty("error");
    expect(db.cashBox.count).not.toHaveBeenCalled();
    expect(db.cashBox.create).not.toHaveBeenCalled();
  });

  it("lists only the selected branch's cashboxes", async () => {
    const result = await getCashboxes();

    expect(result.success).toBe(true);
    expect(db.cashBox.findMany).toHaveBeenCalledWith({
      where: { businessId: "business-a", branchId: "branch-a" },
      include: { branch: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
    });
  });

  it("scopes cashbox updates and deletions to the persisted branch", async () => {
    await updateCashbox("cashbox-a", "Updated");
    await deleteCashbox("cashbox-a");

    expect(db.cashBox.update).toHaveBeenCalledWith({
      where: { id: "cashbox-a", businessId: "business-a", branchId: "branch-a" },
      data: { name: "Updated" },
    });
    expect(db.cashBox.delete).toHaveBeenCalledWith({
      where: { id: "cashbox-a", businessId: "business-a", branchId: "branch-a" },
    });
  });
});
