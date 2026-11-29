import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, orderFindManyMock, saleReturnFindManyMock, stockMovementFindManyMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  orderFindManyMock: vi.fn(),
  saleReturnFindManyMock: vi.fn(),
  stockMovementFindManyMock: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/db", () => ({
  db: {
    order: { findMany: orderFindManyMock },
    saleReturn: { findMany: saleReturnFindManyMock },
    stockMovement: { findMany: stockMovementFindManyMock },
  },
}));

// Exercise the compatibility path too: it must continue to resolve to the
// dedicated action once the implementation is moved out of history.ts.
import { getDailyReportAction } from "@/actions/sales/history";

const featurePath = (...segments: string[]) => resolve(process.cwd(), ...segments);
const callWindowStart = new Date("2026-06-15T13:42:18.000Z");

const successfulData = {
  totalSales: 120,
  totalDiscounts: 5,
  totalReturns: 15,
  netTotal: 105,
  orderCount: 1,
  returnCount: 1,
  paymentMethods: { cash: 80, card: 40 },
  stockMovementCount: 3,
  stockActivity: {
    outs: [{ productId: "product-out", code: "OUT", description: "Outgoing item", quantity: 2 }],
    ins: [{ productId: "product-in", code: "IN", description: "Incoming item", quantity: 5 }],
  },
};

describe("daily report action behavior and request scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1", businessId: "authenticated-business" } });
    orderFindManyMock.mockResolvedValue([{
      total: 120,
      discountAmount: 5,
      paymentMethod: "cash",
      paymentMethod2: "card",
      totalMethod2: 40,
    }]);
    saleReturnFindManyMock.mockResolvedValue([{ total: 15 }]);
    stockMovementFindManyMock.mockResolvedValue([
      { productId: "product-out", quantity: -2, product: { code: "OUT", description: "Outgoing item" } },
      { productId: "product-in", quantity: 5, product: { code: "IN", description: "Incoming item" } },
      { productId: "product-zero", quantity: 0, product: { code: "ZERO", description: "No activity" } },
    ]);
  });

  it("returns the existing calculated payload, including split payments and stock activity", async () => {
    const result = await getDailyReportAction(callWindowStart);

    expect(result).toEqual({ success: true, data: successfulData });
    expect(authMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a missing session", null],
    ["a session without a business", { user: { id: "user-1" } }],
  ])("rejects %s without issuing any tenant-data queries", async (_caseName, session) => {
    authMock.mockResolvedValue(session);

    await expect(getDailyReportAction(callWindowStart)).resolves.toEqual({ error: "No autorizado" });

    expect(orderFindManyMock).not.toHaveBeenCalled();
    expect(saleReturnFindManyMock).not.toHaveBeenCalled();
    expect(stockMovementFindManyMock).not.toHaveBeenCalled();
  });

  it("uses only the business from auth() for all three report queries", async () => {
    await getDailyReportAction(callWindowStart);

    for (const queryMock of [orderFindManyMock, saleReturnFindManyMock, stockMovementFindManyMock]) {
      expect(queryMock).toHaveBeenCalledTimes(1);
      expect(queryMock.mock.calls[0]?.[0]).toMatchObject({
        where: { businessId: "authenticated-business" },
      });
    }
    expect(orderFindManyMock.mock.calls[0]?.[0]).toMatchObject({
      where: { paidStatus: "pago" },
      include: { items: true },
    });
    expect(JSON.stringify(saleReturnFindManyMock.mock.calls[0]?.[0])).toContain("MANUAL_RETURN");
    expect(JSON.stringify(saleReturnFindManyMock.mock.calls[0]?.[0])).toContain("CREDIT_NOTE");
    expect(stockMovementFindManyMock.mock.calls[0]?.[0]).toMatchObject({ include: { product: true } });
  });

  it("normalizes the start and omitted end date to the selected local calendar day", async () => {
    await getDailyReportAction(callWindowStart);

    const expectedStart = new Date(callWindowStart);
    expectedStart.setHours(0, 0, 0, 0);
    const expectedEnd = new Date(callWindowStart);
    expectedEnd.setHours(23, 59, 59, 999);
    for (const queryMock of [orderFindManyMock, saleReturnFindManyMock, stockMovementFindManyMock]) {
      expect(queryMock.mock.calls[0]?.[0]).toMatchObject({
        where: { date: { gte: expectedStart, lte: expectedEnd } },
      });
    }
  });

  it("normalizes an explicit end date independently while keeping the start day boundary", async () => {
    const requestedEnd = new Date("2026-06-19T08:17:33.000Z");
    await getDailyReportAction(callWindowStart, requestedEnd);

    const expectedStart = new Date(callWindowStart);
    expectedStart.setHours(0, 0, 0, 0);
    const expectedEnd = new Date(requestedEnd);
    expectedEnd.setHours(23, 59, 59, 999);
    for (const queryMock of [orderFindManyMock, saleReturnFindManyMock, stockMovementFindManyMock]) {
      expect(queryMock.mock.calls[0]?.[0]).toMatchObject({
        where: { date: { gte: expectedStart, lte: expectedEnd } },
      });
    }
  });

  it("returns the sanitized report failure instead of exposing database details", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    orderFindManyMock.mockRejectedValue(new Error("secret Prisma connection details"));

    await expect(getDailyReportAction(callWindowStart)).resolves.toEqual({
      success: false,
      error: "Error al generar el reporte",
    });

    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe("report Server Action and import boundaries", () => {
  it("defines the report in a dedicated module with a module-level server directive and date-only arguments", () => {
    const dedicatedPath = featurePath("src", "actions", "sales", "get-daily-report.ts");
    let source = "";
    try {
      source = readFileSync(dedicatedPath, "utf8");
    } catch {
      // Keep this an assertion failure (the intentional TDD red state), not a
      // test-loader failure, while the Developer has not created the module.
    }

    expect(source).toMatch(/^\s*["']use server["'];/);
    expect(source.match(/^[\t ]*["']use server["'];?\s*$/gm)).toHaveLength(1);
    expect(source).toMatch(/export\s+const\s+getDailyReportAction\s*=\s*async\s*\(\s*startDate:\s*Date\s*,\s*endDate\?:\s*Date\s*\)/);
    const actionOffset = source.indexOf("export const getDailyReportAction");
    const authOffset = source.indexOf("await auth()", actionOffset);
    expect(actionOffset).toBeGreaterThanOrEqual(0);
    expect(authOffset).toBeGreaterThan(actionOffset);
    expect(source).toMatch(/session\?\.user\?\.businessId/);
  });

  it("keeps history as a mixed module and preserves named compatibility exports", () => {
    const history = readFileSync(featurePath("src", "actions", "sales", "history.ts"), "utf8");
    const salesBarrel = readFileSync(featurePath("src", "actions", "sales", "index.ts"), "utf8");

    expect(history).not.toMatch(/^\s*["']use server["'];/);
    expect(history).toMatch(/export\s*\{\s*getDailyReportAction\s*\}\s*from\s*["']\.\/get-daily-report["']/);
    expect(history).toMatch(/export\s+function\s+mapOrderToBillState|export\s+const\s+mapOrderToBillState/);
    expect(salesBarrel).toMatch(/export\s*\*\s*from\s*["']\.\/history["']/);
    expect(typeof getDailyReportAction).toBe("function");
  });

  it("has PeriodicReport call the dedicated action without importing server auth or Prisma", () => {
    const component = readFileSync(featurePath("src", "components", "PeriodicReport.tsx"), "utf8");

    expect(component).toMatch(/import\s*\{\s*getDailyReportAction\s*\}\s*from\s*["']@\/actions\/sales\/get-daily-report["']/);
    expect(component).not.toMatch(/from\s*["']@\/actions\/sales(?:["']|\/history["'])/);
    expect(component).not.toMatch(/import[^;]*\b(?:auth|Prisma|db)\b/);
    expect(component).toMatch(/getDailyReportAction\(startDate,\s*endDate\)/);
    expect(component).toMatch(/if\s*\(res\.success\)\s*\{\s*setReport\(res\.data/);
    expect(component).toMatch(/setLoading\(false\)/);
  });

  it("retains daily, monthly, and yearly ranges and all three protected-page report instances", () => {
    const component = readFileSync(featurePath("src", "components", "PeriodicReport.tsx"), "utf8");
    const page = readFileSync(featurePath("src", "app", "(protected)", "report", "page.tsx"), "utf8");

    expect(component).toMatch(/let\s+startDate\s*=\s*selectedDate/);
    expect(component).toMatch(/let\s+endDate\s*=\s*selectedDate/);
    expect(component).toMatch(/period\s*===\s*["']monthly["'][\s\S]*?startDate\s*=\s*startOfMonth\(selectedDate\)[\s\S]*?endDate\s*=\s*endOfMonth\(selectedDate\)/);
    expect(component).toMatch(/period\s*===\s*["']yearly["'][\s\S]*?startDate\s*=\s*startOfYear\(selectedDate\)[\s\S]*?endDate\s*=\s*endOfYear\(selectedDate\)/);
    expect(page).toMatch(/const\s+session\s*=\s*await\s+auth\(\)/);
    for (const period of ["daily", "monthly", "yearly"]) {
      expect(page).toMatch(new RegExp(`<PeriodicReport\\s+session=\\{session\\}\\s+period=["']${period}["']`));
    }
    expect(page.match(/<Suspense\b/g)).toHaveLength(3);
  });
});
