"use server";

import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";
import { PAGINATION } from "@/lib/pagination";
import type BillState from "@/models/BillState";
import { mapApiSaleToBillState, type ApiSale } from "@/lib/sales/map-api-sale";

export interface SalesFilters {
  documentTypes: ("FACTURA" | "FACTURA_C" | "REMITO")[];
  paymentMethods: string[];
  startDate?: string;
  endDate?: string;
  seller?: string;
}

export interface GetSalesParams {
  cursor?: string;
  take?: number;
  filters?: SalesFilters;
}

export interface GetSalesResult {
  sales: BillState[];
  nextCursor: string | null;
  error?: string;
}

type ApiSalesPage = {
  data: ApiSale[];
  page: { next_cursor: string | null; has_more: boolean; limit: number };
};

export const getSalesAction = async (
  params?: GetSalesParams,
): Promise<GetSalesResult> => {
  try {
    const session = await auth();
    if (!session?.user?.businessId) {
      return { sales: [], nextCursor: null };
    }

    const requestedTake = params?.take ?? PAGINATION.SALES_MAX;
    const take = Number.isFinite(requestedTake)
      ? Math.min(Math.max(Math.floor(requestedTake), 1), PAGINATION.SALES_MAX)
      : PAGINATION.SALES_MAX;
    const query = new URLSearchParams({
      limit: String(take),
    });
    if (params?.cursor) query.set("cursor", params.cursor);
    const filters = params?.filters;
    if (filters?.seller) query.set("seller", filters.seller);
    if (filters?.startDate) query.set("from", new Date(filters.startDate).toISOString());
    if (filters?.endDate) query.set("to", new Date(filters.endDate).toISOString());
    if (filters?.paymentMethods?.length === 1) {
      query.set("payment_method", filters.paymentMethods[0]);
    }

    const response = await apiFetch<ApiSalesPage>(
      `/sales?${query.toString()}`,
    );
    let sales = response.data.map(mapApiSaleToBillState);
    const documentTypes = new Set(filters?.documentTypes ?? []);
    if (documentTypes.size > 0) {
      sales = sales.filter((sale) => {
        const isRemito = !sale.billType || sale.billType === "Remito";
        return isRemito ? documentTypes.has("REMITO") : documentTypes.has("FACTURA") || documentTypes.has("FACTURA_C");
      });
    }
    return { sales, nextCursor: response.page.next_cursor };
  } catch (error) {
    console.error("Sales query failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      sales: [],
      nextCursor: null,
      error: "No se pudieron cargar las ventas",
    };
  }
};
