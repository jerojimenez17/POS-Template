"use server";

import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";
import type { OrderUpdateWithUser } from "./history";

export type { OrderUpdateWithUser } from "./history";

type ApiSaleHistory = {
  id: string;
  order_id: string;
  version: number;
  type: string;
  message: string | null;
  changes: Record<string, unknown> | null;
  snapshot: Record<string, unknown> | null;
  date: string;
  updated_by_id: string;
  updated_by_name: string | null;
  updated_by_email: string | null;
};

export async function getSaleHistoryAction(
  orderId: string,
): Promise<OrderUpdateWithUser[]> {
  if (typeof orderId !== "string" || orderId.trim().length === 0) {
    throw new Error("El ID de venta es inválido");
  }

  const session = await auth();
  if (!session?.user?.businessId) {
    throw new Error("No autorizado");
  }

  try {
    const history = await apiFetch<ApiSaleHistory[]>(
      `/sales/${encodeURIComponent(orderId)}/history`,
    );
    const businessId = session.user.businessId;
    return history.map((row) => ({
      id: row.id,
      orderId: row.order_id,
      businessId,
      updatedById: row.updated_by_id,
      version: row.version,
      type: row.type as OrderUpdateWithUser["type"],
      message: row.message,
      date: new Date(row.date),
      snapshot: row.snapshot as OrderUpdateWithUser["snapshot"],
      changes: row.changes as OrderUpdateWithUser["changes"],
      updatedBy: {
        name: row.updated_by_name,
        email: row.updated_by_email,
      },
    }));
  } catch (error) {
    console.error("Error fetching sale history:", error);
    throw new Error("No se pudo obtener el historial de la venta");
  }
}
