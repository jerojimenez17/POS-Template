"use server";

import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";
import { getDailyReportAction as runDailyReport } from "./history";
import { format } from "date-fns";

// `history.ts` is a server-only module without the "use server" directive, so
// importing its report function directly into the client component bundled
// Prisma/auth into the browser and the report never loaded. This thin server
// action preserves the implementation while giving the client a real action
// boundary (same pattern as get-sales.ts / unique-sellers.ts).
export const getDailyReportAction = async (startDate: Date, endDate?: Date) => {
  return runDailyReport(startDate, endDate);
};


export interface RankingRow {
  productId: string;
  code: string | null;
  description: string | null;
  price: number;
  quantity: number;
  totalIncome: number;
}

type ApiRanking = {
  product_id: string;
  code: string | null;
  description: string | null;
  price: string;
  quantity: string;
  total_income: string;
};

export const getRankingsAction = async (
  year: number,
  month: number,
  limit = 8,
): Promise<{ success: true; data: RankingRow[] } | { success: false; error: string }> => {
  const session = await auth();
  if (!session?.user?.businessId) return { success: false, error: "No autorizado" };

  try {
    const response = await apiFetch<{ rows: ApiRanking[] }>(
      `/reports/rankings?year=${year}&month=${month}&limit=${limit}`,
    );
    return {
      success: true,
      data: response.rows.map((row) => ({
        productId: row.product_id,
        code: row.code,
        description: row.description,
        price: Number(row.price),
        quantity: Number(row.quantity),
        totalIncome: Number(row.total_income),
      })),
    };
  } catch (error) {
    console.error("Rankings query failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return { success: false, error: "No se pudieron cargar los productos m\u00e1s vendidos" };
  }
};


export interface ReportOverviewDay {
  date: string;
  sales: number;
  orderCount: number;
}

export interface ReportOverviewData {
  totalSales: number;
  orderCount: number;
  totalDiscounts: number;
  totalReturns: number;
  returnCount: number;
  netTotal: number;
  fiscalSales: number;
  fiscalOrderCount: number;
  remitoSales: number;
  remitoOrderCount: number;
  paymentMethods: Record<string, number>;
  stockMovementCount: number;
  stockActivity: { ins: Array<{ quantity: number }>; outs: Array<{ quantity: number }> };
  days: ReportOverviewDay[];
}

type ApiOverviewDay = { date: string; sales: string; orders: number };
type ApiOverview = {
  total_sales: string; order_count: number; total_discounts: string; total_returns: string;
  return_count: number; net_total: string; fiscal_sales: string; fiscal_order_count: number;
  remito_sales: string; remito_order_count: number; payment_methods: Record<string, string>;
  stock_movement_count: number;
  stock_activity: { ins: Array<{ quantity: string }>; outs: Array<{ quantity: string }> };
  days: ApiOverviewDay[];
};

export const getReportOverviewAction = async (
  from: Date,
  to: Date,
): Promise<{ success: true; data: ReportOverviewData } | { success: false; error: string }> => {
  const session = await auth();
  if (!session?.user?.businessId) return { success: false, error: "No autorizado" };

  try {
    const [fromDay, toDay] = [format(from, "yyyy-MM-dd"), format(to, "yyyy-MM-dd")];
    const response = await apiFetch<ApiOverview>(`/reports/overview?from=${fromDay}&to=${toDay}`);
    return {
      success: true,
      data: {
        totalSales: Number(response.total_sales),
        orderCount: response.order_count,
        totalDiscounts: Number(response.total_discounts),
        totalReturns: Number(response.total_returns),
        returnCount: response.return_count,
        netTotal: Number(response.net_total),
        fiscalSales: Number(response.fiscal_sales),
        fiscalOrderCount: response.fiscal_order_count,
        remitoSales: Number(response.remito_sales),
        remitoOrderCount: response.remito_order_count,
        paymentMethods: Object.fromEntries(Object.entries(response.payment_methods).map(([key, value]) => [key, Number(value)])),
        stockMovementCount: response.stock_movement_count,
        stockActivity: {
          ins: response.stock_activity.ins.map((item) => ({ quantity: Number(item.quantity) })),
          outs: response.stock_activity.outs.map((item) => ({ quantity: Number(item.quantity) })),
        },
        days: response.days.map((day) => ({ date: day.date, sales: Number(day.sales), orderCount: day.orders })),
      },
    };
  } catch (error) {
    console.error("Report overview query failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { success: false, error: "No se pudo cargar el overview del reporte" };
  }
};
