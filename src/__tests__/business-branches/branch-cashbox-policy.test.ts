import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCashbox } from "@/actions/cashbox";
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
    cashBox: {
      count: vi.fn(),
      create: vi.fn(),
    },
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
    vi.mocked(db.cashBox.count).mockResolvedValue(0 as never);
    (db.cashBox.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "new-box" });
  });

  it("allows the first box in each branch while hasMultiCashbox is false", async () => {
    // The third argument is the branch selector added by the branch-aware action;
    // the widened callable keeps this test type-checking before that implementation exists.
    const createBranchCashbox = createCashbox as unknown as (
      name: string,
      initialTotal: number,
      branchId: string,
    ) => Promise<{ success?: boolean; error?: string }>;

    const first = await createBranchCashbox("Main A", 0, "branch-a");
    const second = await createBranchCashbox("Main B", 0, "branch-b");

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
});
