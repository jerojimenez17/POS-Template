"use server";

import { apiErrorMessage, apiFetch } from "@/lib/api/client";

export type RankedProduct = {
  id: string;
  code: string;
  nombre: string;
  price: number;
  ventas: number;
};

type ApiRanking = {
  product_id: string;
  code: string | null;
  description: string | null;
  price: string;
  quantity: string;
  total_income: string;
};

type ApiRankingResponse = {
  month: number;
  year: number;
  timezone: string;
  rows: ApiRanking[];
};

export const getProductRankingsAction = async (
  month: string,
): Promise<RankedProduct[]> => {
  const [yearStr, monthStr] = month.split("-");
  const year = Number.parseInt(yearStr, 10);
  const monthNum = Number.parseInt(monthStr, 10);
  if (!Number.isInteger(year) || !Number.isInteger(monthNum)) return [];

  try {
    const response = await apiFetch<ApiRankingResponse>(
      `/reports/rankings?year=${year}&month=${monthNum}&limit=200`,
    );
    return response.rows.map((row) => ({
      id: row.product_id,
      code: row.code || "",
      nombre: row.description || "",
      price: Number(row.price),
      ventas: Number(row.quantity),
    }));
  } catch (error) {
    console.error("Error fetching product rankings", apiErrorMessage(error, "unknown"));
    return [];
  }
};
