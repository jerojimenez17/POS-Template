import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDailyReportAction } from "@/actions/sales/get-daily-report";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { resolveBranchScope } from "@/lib/server/branch-context";

const { orderFindMany, saleReturnFindMany, stockMovementFindMany } = vi.hoisted(() => ({
  orderFindMany: vi.fn(),
  saleReturnFindMany: vi.fn(),
  stockMovementFindMany: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/server/branch-context", () => ({ resolveBranchScope: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    order: { findMany: orderFindMany },
    saleReturn: { findMany: saleReturnFindMany },
    stockMovement: { findMany: stockMovementFindMany },
  },
}));

describe("daily report branch scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN", businessId: "business-1" },
    } as never);
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "branch",
      branchId: "branch-a",
      branchName: "Centro",
    });
    vi.mocked(db.order.findMany).mockResolvedValue([] as never);
    vi.mocked(db.saleReturn.findMany).mockResolvedValue([] as never);
    vi.mocked(db.stockMovement.findMany).mockResolvedValue([] as never);
  });

  it("filters orders, returns, and stock activity to the selected branch", async () => {
    await getDailyReportAction(new Date("2026-06-15T12:00:00.000Z"));

    expect(db.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ businessId: "business-1", branchId: "branch-a" }),
    }));
    expect(db.saleReturn.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        businessId: "business-1",
        order: { branchId: "branch-a" },
      }),
    }));
    expect(db.stockMovement.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ businessId: "business-1", branchId: "branch-a" }),
    }));
  });

  it("keeps all Business branches and legacy rows in the consolidated report", async () => {
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: true,
      scope: "all",
      branchId: null,
      branchName: null,
    });

    await getDailyReportAction(new Date("2026-06-15T12:00:00.000Z"));

    const orderQuery = vi.mocked(db.order.findMany).mock.calls[0]?.[0];
    const returnQuery = vi.mocked(db.saleReturn.findMany).mock.calls[0]?.[0];
    const movementQuery = vi.mocked(db.stockMovement.findMany).mock.calls[0]?.[0];
    expect(orderQuery?.where).toEqual(expect.objectContaining({ businessId: "business-1" }));
    expect(orderQuery?.where).not.toHaveProperty("branchId");
    expect(returnQuery?.where).not.toHaveProperty("order");
    expect(movementQuery?.where).not.toHaveProperty("branchId");
  });

  it("does not add branch predicates when the feature is off", async () => {
    vi.mocked(resolveBranchScope).mockResolvedValue({
      featureEnabled: false,
      scope: "legacy",
      branchId: null,
      branchName: null,
    });

    await getDailyReportAction(new Date("2026-06-15T12:00:00.000Z"));

    const orderQuery = vi.mocked(db.order.findMany).mock.calls[0]?.[0];
    const returnQuery = vi.mocked(db.saleReturn.findMany).mock.calls[0]?.[0];
    const movementQuery = vi.mocked(db.stockMovement.findMany).mock.calls[0]?.[0];
    expect(orderQuery?.where).not.toHaveProperty("branchId");
    expect(returnQuery?.where).not.toHaveProperty("order");
    expect(movementQuery?.where).not.toHaveProperty("branchId");
  });
});
