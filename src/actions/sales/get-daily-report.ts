"use server";

import { eachDayOfInterval, eachMonthOfInterval, format, startOfMonth } from "date-fns";
import { auth } from "@/auth";
import type { StockActivityItem } from "@/components/StockActivityModal";
import { db } from "@/lib/db";
import { fail } from "@/lib/action-result";
import { resolveBranchScope } from "@/lib/server/branch-context";
import {
  classifySalesDocument,
  hasValidSalesPresentationCae,
  type SalesDocumentClass,
} from "@/services/sales-document-classification";
import type { ReportDocumentTotals, ReportSeriesGranularity, ReportSeriesPoint } from "@/types/report";

interface ReportOrder {
  date: Date;
  total: number;
  discountAmount: number;
  paymentMethod: string | null;
  paymentMethod2: string | null;
  totalMethod2: number | null;
  billType: string | null;
  afipVoucherType: number | null;
  CAE: unknown;
}

interface ReportReturn {
  date: Date;
  total: number;
}

function buildSalesSeries(
  orders: ReportOrder[],
  returns: ReportReturn[],
  start: Date,
  end: Date,
  granularity: ReportSeriesGranularity | undefined,
): ReportSeriesPoint[] {
  if ((granularity !== "day" && granularity !== "month") || start > end) return [];

  const intervals = granularity === "day"
    ? eachDayOfInterval({ start, end })
    : eachMonthOfInterval({ start: startOfMonth(start), end: startOfMonth(end) });
  const series = new Map<string, ReportSeriesPoint>();

  for (const interval of intervals) {
    const period = granularity === "day"
      ? format(interval, "yyyy-MM-dd")
      : format(interval, "yyyy-MM");
    series.set(period, { period, sales: 0, returns: 0 });
  }

  for (const order of orders) {
    const period = granularity === "day"
      ? format(order.date, "yyyy-MM-dd")
      : format(order.date, "yyyy-MM");
    const point = series.get(period);
    if (point) point.sales += order.total;
  }

  for (const saleReturn of returns) {
    const period = granularity === "day"
      ? format(saleReturn.date, "yyyy-MM-dd")
      : format(saleReturn.date, "yyyy-MM");
    const point = series.get(period);
    if (point) point.returns += saleReturn.total;
  }

  return Array.from(series.values());
}

function classifyReportDocument(order: ReportOrder): SalesDocumentClass {
  // Match receipt output: a missing/invalid CAE is a Remito, even if a stale
  // scalar billType still contains the default "Factura B".
  if (!hasValidSalesPresentationCae(order.CAE)) return "REMITO";
  return classifySalesDocument(order as unknown as Record<string, unknown>);
}

function buildDocumentTotals(orders: ReportOrder[]): ReportDocumentTotals {
  const totals: ReportDocumentTotals = {
    INVOICE_A: { amount: 0, count: 0 },
    INVOICE_B: { amount: 0, count: 0 },
    INVOICE_C: { amount: 0, count: 0 },
    REMITO: { amount: 0, count: 0 },
    UNKNOWN: { amount: 0, count: 0 },
  };
  const documentTypeMap: Record<SalesDocumentClass, keyof ReportDocumentTotals> = {
    INVOICE_A: "INVOICE_A",
    INVOICE_B: "INVOICE_B",
    INVOICE_C: "INVOICE_C",
    REMITO: "REMITO",
    UNKNOWN: "UNKNOWN",
  };

  for (const order of orders) {
    const type = documentTypeMap[classifyReportDocument(order)];
    totals[type].amount += order.total;
    totals[type].count += 1;
  }

  return totals;
}

export const getDailyReportAction = async (
  startDate: Date,
  endDate?: Date,
  seriesGranularity?: ReportSeriesGranularity,
) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  const userId = session?.user?.id;
  if (!businessId || !userId) return { error: "No autorizado" };

  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = endDate ? new Date(endDate) : new Date(startDate);
  end.setHours(23, 59, 59, 999);

  try {
    const branchScope = await resolveBranchScope({
      userId,
      businessId,
      role: session.user.role,
    });
    if (branchScope.scope === "unassigned") {
      return fail("El usuario no tiene una sucursal activa asignada.", "FORBIDDEN");
    }

    const [orders, returns, stockMovements] = await Promise.all([
      db.order.findMany({
        where: {
          businessId,
          date: { gte: start, lte: end },
          paidStatus: "pago",
          ...(branchScope.scope === "branch" ? { branchId: branchScope.branchId } : {}),
        },
        select: {
          date: true,
          total: true,
          discountAmount: true,
          paymentMethod: true,
          paymentMethod2: true,
          totalMethod2: true,
          billType: true,
          afipVoucherType: true,
          CAE: true,
        },
      }),
      db.saleReturn.findMany({
        where: {
          businessId,
          date: { gte: start, lte: end },
          ...(branchScope.scope === "branch" ? { order: { branchId: branchScope.branchId } } : {}),
          NOT: { status: "REJECTED" },
          OR: [
            { kind: "MANUAL_RETURN", status: { in: ["PENDING", "AUTHORIZED"] } },
            { kind: "CREDIT_NOTE", status: "AUTHORIZED" },
          ],
        },
        select: { date: true, total: true },
      }),
      db.stockMovement.findMany({
        where: {
          businessId,
          date: { gte: start, lte: end },
          ...(branchScope.scope === "branch" ? { branchId: branchScope.branchId } : {}),
        },
        include: { product: true },
      }),
    ]);

    const totalSales = orders.reduce((acc: number, o: ReportOrder) => acc + o.total, 0);
    const totalDiscounts = orders.reduce((acc: number, o: ReportOrder) => acc + o.discountAmount, 0);
    const totalReturns = returns.reduce((acc: number, r: ReportReturn) => acc + r.total, 0);
    const salesSeries = buildSalesSeries(orders, returns, start, end, seriesGranularity);
    const documentTotals = buildDocumentTotals(orders);

    const paymentMethods: Record<string, number> = {};
    orders.forEach((o: ReportOrder) => {
      if (o.paymentMethod) {
        const amount1 = o.total - (o.totalMethod2 || 0);
        paymentMethods[o.paymentMethod] = (paymentMethods[o.paymentMethod] || 0) + amount1;
      }
      if (o.paymentMethod2 && (o.totalMethod2 || 0) > 0) {
        paymentMethods[o.paymentMethod2] = (paymentMethods[o.paymentMethod2] || 0) + (o.totalMethod2 || 0);
      }
    });

    const outsMap = new Map<string, StockActivityItem>();
    const insMap = new Map<string, StockActivityItem>();

    stockMovements.forEach((sm) => {
      if (sm.quantity === 0) return;
      const isOut = sm.quantity < 0;
      const absQty = Math.abs(sm.quantity);

      const targetMap = isOut ? outsMap : insMap;
      const existing = targetMap.get(sm.productId) || {
        productId: sm.productId,
        code: sm.product?.code || "",
        description: sm.product?.description || "Producto eliminado",
        quantity: 0,
      };

      existing.quantity += absQty;
      targetMap.set(sm.productId, existing);
    });

    const outs = Array.from(outsMap.values()).sort((a, b) => b.quantity - a.quantity);
    const ins = Array.from(insMap.values()).sort((a, b) => b.quantity - a.quantity);

    return {
      success: true,
      data: {
        totalSales,
        totalDiscounts,
        totalReturns,
        netTotal: totalSales - totalReturns,
        orderCount: orders.length,
        returnCount: returns.length,
        paymentMethods,
        salesSeries,
        documentTotals,
        stockMovementCount: stockMovements.length,
        stockActivity: { outs, ins },
      },
    };
  } catch (error) {
    console.error("Error fetching daily report:", error);
    return fail("Error al generar el reporte");
  }
};
