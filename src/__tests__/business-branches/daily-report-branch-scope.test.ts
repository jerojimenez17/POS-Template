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

  it("returns a complete daily sales and returns series for a selected month", async () => {
    vi.mocked(db.order.findMany).mockResolvedValue([
      { date: new Date(2026, 5, 1, 10), total: 120, discountAmount: 0 },
      { date: new Date(2026, 5, 3, 14), total: 80, discountAmount: 0 },
    ] as never);
    vi.mocked(db.saleReturn.findMany).mockResolvedValue([
      { date: new Date(2026, 5, 3, 16), total: 25 },
    ] as never);

    const result = await getDailyReportAction(
      new Date(2026, 5, 1),
      new Date(2026, 5, 30),
      "day",
    );

    expect(result).toMatchObject({ success: true });
    if ("data" in result) {
      expect(result.data.salesSeries.slice(0, 3)).toEqual([
        { period: "2026-06-01", sales: 120, returns: 0 },
        { period: "2026-06-02", sales: 0, returns: 0 },
        { period: "2026-06-03", sales: 80, returns: 25 },
      ]);
      expect(result.data.salesSeries).toHaveLength(30);
    }
    expect(db.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ branchId: "branch-a" }),
    }));
    expect(db.saleReturn.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ order: { branchId: "branch-a" } }),
    }));
  });

  it("returns all twelve monthly buckets for a selected year", async () => {
    vi.mocked(db.order.findMany).mockResolvedValue([
      { date: new Date(2026, 0, 5, 10), total: 100, discountAmount: 0 },
      { date: new Date(2026, 11, 5, 10), total: 75, discountAmount: 0 },
    ] as never);
    vi.mocked(db.saleReturn.findMany).mockResolvedValue([
      { date: new Date(2026, 2, 8, 12), total: 10 },
    ] as never);

    const result = await getDailyReportAction(
      new Date(2026, 0, 1),
      new Date(2026, 11, 31),
      "month",
    );

    expect(result).toMatchObject({ success: true });
    if ("data" in result) {
      expect(result.data.salesSeries).toEqual(expect.arrayContaining([
        { period: "2026-01", sales: 100, returns: 0 },
        { period: "2026-02", sales: 0, returns: 0 },
        { period: "2026-03", sales: 0, returns: 10 },
        { period: "2026-12", sales: 75, returns: 0 },
      ]));
      expect(result.data.salesSeries).toHaveLength(12);
    }
  });

  it("includes the leap day in a February daily series", async () => {
    const result = await getDailyReportAction(
      new Date(2024, 1, 1),
      new Date(2024, 1, 29),
      "day",
    );

    expect(result).toMatchObject({ success: true });
    if ("data" in result) {
      expect(result.data.salesSeries).toHaveLength(29);
      expect(result.data.salesSeries.at(-1)).toEqual({
        period: "2024-02-29",
        sales: 0,
        returns: 0,
      });
    }
  });

  it("classifies orders without a CAE as remitos, even when their bill type retains the invoice default", async () => {
    const date = new Date(2026, 5, 15, 10);
    vi.mocked(db.order.findMany).mockResolvedValue([
      { date, total: 100, discountAmount: 0, billType: "Factura A", afipVoucherType: 1, CAE: "11111111111111" },
      { date, total: 200, discountAmount: 0, billType: "Factura B", afipVoucherType: 6, CAE: "22222222222222" },
      { date, total: 300, discountAmount: 0, billType: "Factura C", afipVoucherType: 11, CAE: "33333333333333" },
      { date, total: 40, discountAmount: 0, billType: "Remito", afipVoucherType: null, CAE: null },
      { date, total: 10, discountAmount: 0, billType: "Factura B", afipVoucherType: null, CAE: null },
      { date, total: 25, discountAmount: 0, billType: null, afipVoucherType: null, CAE: null },
      { date, total: 7, discountAmount: 0, billType: "Factura B", afipVoucherType: 1, CAE: "44444444444444" },
    ] as never);

    const result = await getDailyReportAction(date);

    expect(result).toMatchObject({
      success: true,
      data: {
        documentTotals: {
          INVOICE_A: { amount: 100, count: 1 },
          INVOICE_B: { amount: 200, count: 1 },
          INVOICE_C: { amount: 300, count: 1 },
          REMITO: { amount: 75, count: 3 },
          UNKNOWN: { amount: 7, count: 1 },
        },
      },
    });
    expect(db.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ branchId: "branch-a" }),
      select: expect.objectContaining({ billType: true, afipVoucherType: true, CAE: true }),
    }));
  });
});
