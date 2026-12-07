"use server";

import { auth } from "@/auth";
import type { StockActivityItem } from "@/components/StockActivityModal";
import { db } from "@/lib/db";
import { fail } from "@/lib/action-result";
import { resolveBranchScope } from "@/lib/server/branch-context";

interface ReportOrder {
  total: number;
  discountAmount: number;
  paymentMethod: string | null;
  paymentMethod2: string | null;
  totalMethod2: number | null;
}

interface ReportReturn {
  total: number;
}

export const getDailyReportAction = async (startDate: Date, endDate?: Date) => {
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
        include: { items: true },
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
        include: { items: true },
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
        stockMovementCount: stockMovements.length,
        stockActivity: { outs, ins },
      },
    };
  } catch (error) {
    console.error("Error fetching daily report:", error);
    return fail("Error al generar el reporte");
  }
};
