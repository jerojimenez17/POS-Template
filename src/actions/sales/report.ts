"use server";

import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";
import { getDailyReportAction as runDailyReport } from "./history";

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
