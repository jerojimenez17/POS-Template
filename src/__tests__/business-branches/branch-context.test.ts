import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import { setActiveBranchAction } from "@/actions/branches";
import { resolveBranchScope } from "@/lib/server/branch-context";
import { db } from "@/lib/db";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  featuresFindUnique: vi.fn(),
  userFindFirst: vi.fn(),
  userUpdate: vi.fn(),
  branchFindFirst: vi.fn(),
  branchFindMany: vi.fn(),
  sessionFindFirst: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.transaction,
    businessFeatures: { findUnique: mocks.featuresFindUnique },
    user: { findFirst: mocks.userFindFirst, update: mocks.userUpdate },
    branch: { findFirst: mocks.branchFindFirst, findMany: mocks.branchFindMany },
    cashboxSession: { findFirst: mocks.sessionFindFirst },
  },
}));

describe("server-resolved branch context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.featuresFindUnique.mockResolvedValue({ hasBranches: true });
    mocks.userFindFirst.mockResolvedValue({
      role: "ADMIN",
      branchId: null,
      selectedBranchId: null,
      branch: null,
      selectedBranch: null,
    });
    mocks.branchFindFirst.mockResolvedValue(null);
    mocks.branchFindMany.mockResolvedValue([]);
    mocks.sessionFindFirst.mockResolvedValue(null);
    mocks.userUpdate.mockResolvedValue({});
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
      businessFeatures: { findUnique: mocks.featuresFindUnique },
      user: { findFirst: mocks.userFindFirst, update: mocks.userUpdate },
      branch: { findFirst: mocks.branchFindFirst },
      cashboxSession: { findFirst: mocks.sessionFindFirst },
    };
    mocks.transaction.mockImplementation(async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx));
    mocks.auth.mockResolvedValue({
      user: { id: "admin-a", businessId: "business-a", role: "ADMIN" },
    });
  });

  it("keeps missing feature rows on the legacy path without a branch selection", async () => {
    mocks.featuresFindUnique.mockResolvedValue(null);

    const scope = await resolveBranchScope({ userId: "admin-a", businessId: "business-a", role: "ADMIN" });

    expect(scope).toEqual({ featureEnabled: false, scope: "legacy", branchId: null, branchName: null });
  });

  it("does not trust an admin selection outside the authenticated Business", async () => {
    mocks.userFindFirst.mockResolvedValue({
      role: "ADMIN",
      branchId: null,
      selectedBranchId: "foreign-branch",
      branch: null,
      selectedBranch: { id: "foreign-branch", name: "Other", businessId: "business-b", isActive: true },
    });

    const scope = await resolveBranchScope({ userId: "admin-a", businessId: "business-a", role: "ADMIN" });

    expect(db.user.findFirst).toHaveBeenCalledWith({
      where: { id: "admin-a", businessId: "business-a" },
      select: {
        role: true,
        branchId: true,
        branch: { select: { id: true, name: true, businessId: true, isActive: true } },
        selectedBranchId: true,
        selectedBranch: { select: { id: true, name: true, businessId: true, isActive: true } },
      },
    });
    expect(scope).toEqual({ featureEnabled: true, scope: "all", branchId: null, branchName: null });
  });

  it("uses the persisted USER assignment and ignores the admin selection", async () => {
    mocks.userFindFirst.mockResolvedValue({
      role: "USER",
      branchId: "branch-a",
      branch: { id: "branch-a", name: "Centro", businessId: "business-a", isActive: true },
    });

    const scope = await resolveBranchScope({ userId: "seller-a", businessId: "business-a", role: "USER" });

    expect(scope).toEqual({ featureEnabled: true, scope: "branch", branchId: "branch-a", branchName: "Centro" });
    expect(db.branch.findFirst).not.toHaveBeenCalled();
  });

  it("refuses to change an admin's selected branch while their cashbox is open elsewhere", async () => {
    mocks.auth.mockResolvedValue({
      user: { id: "admin-a", businessId: "business-a", role: "ADMIN" },
    });
    mocks.branchFindFirst.mockResolvedValue({ id: "branch-b" });
    mocks.sessionFindFirst.mockResolvedValue({
      branchId: "branch-a",
      cashbox: { branchId: "branch-a", name: "Caja Centro" },
    });

    const result = await setActiveBranchAction("branch-b");

    expect(result).toEqual({
      success: false,
      error: "Cierra la caja Caja Centro antes de cambiar la sucursal activa.",
    });
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });
});
