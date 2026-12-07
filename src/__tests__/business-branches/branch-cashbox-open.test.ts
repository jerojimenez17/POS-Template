import { beforeEach, describe, expect, it, vi } from "vitest";
import { openSession } from "@/actions/cashbox";
import { assertWritePermission, requireFeature } from "@/lib/auth-gates";
import { auth } from "../../../auth";
import { db } from "@/lib/db";

vi.mock("../../../auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn(),
  requireFeature: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: vi.fn(),
    businessFeatures: { findUnique: vi.fn() },
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("branch cashbox session opening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(assertWritePermission).mockResolvedValue({ success: true } as never);
    vi.mocked(requireFeature).mockResolvedValue({ success: false, error: "disabled" } as never);
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-a", businessId: "business-a", role: "ADMIN", features: { hasBranches: true } },
    } as never);
    vi.mocked(db.businessFeatures.findUnique).mockResolvedValue({ hasBranches: true } as never);
  });

  it("locks the Business and opens the session on the ADMIN's persisted selected branch", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
      businessFeatures: { findUnique: vi.fn().mockResolvedValue({ hasBranches: true, hasMultiCashbox: false }) },
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: "admin-a",
          role: "ADMIN",
          branchId: null,
          selectedBranchId: "branch-a",
          cashboxId: null,
          branch: null,
          selectedBranch: { id: "branch-a", name: "Centro", businessId: "business-a", isActive: true },
        }),
      },
      cashboxSession: {
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue({ id: "session-a", branchId: "branch-a" }),
      },
      cashBox: {
        findFirst: vi.fn().mockResolvedValue({ id: "cashbox-a", branchId: "branch-a" }),
      },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await openSession(100);

    expect("success" in result && result.success).toBe(true);
    expect(tx.$queryRaw).toHaveBeenCalledOnce();
    expect(tx.cashboxSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        businessId: "business-a",
        userId: "admin-a",
        branchId: "branch-a",
        cashboxId: "cashbox-a",
        initialBalance: 100,
        status: "OPEN",
      }),
    });
  });

  it("rejects opening from the consolidated context without writing a session", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
      businessFeatures: { findUnique: vi.fn().mockResolvedValue({ hasBranches: true, hasMultiCashbox: false }) },
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: "admin-a",
          role: "ADMIN",
          branchId: null,
          selectedBranchId: null,
          cashboxId: null,
          branch: null,
          selectedBranch: null,
        }),
      },
      cashboxSession: { findFirst: vi.fn(), count: vi.fn(), create: vi.fn() },
      cashBox: { findFirst: vi.fn() },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await openSession(0);

    expect("success" in result && result.success).toBe(false);
    expect("error" in result ? result.error : "").toContain("Selecciona una sucursal");
    expect(tx.cashboxSession.create).not.toHaveBeenCalled();
  });
});
