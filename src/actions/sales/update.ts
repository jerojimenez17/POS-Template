"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { assertWritePermission } from "@/lib/auth-gates";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { pusherServer } from "@/lib/pusher-server";

const caeSchema = z
  .object({
    CAE: z.object({
      CAE: z.string(),
      vencimiento: z.string(),
      nroComprobante: z.union([z.string(), z.number()]),
      qrData: z.string(),
      ptoVenta: z.union([z.string(), z.number()]).optional(),
      fiscalSnapshotToken: z.string().length(64).optional(),
    }),
    IVACondition: z.string(),
    documentType: z.enum(["", "CUIT", "DNI"]).optional(),
    documentNumber: z.union([z.string(), z.number()]).optional(),
    paidMethod: z.string(),
    billType: z.string().optional(),
  })
  .strict();

/**
 * Fiscal issuance is persisted by the API. This action remains as a
 * compatibility boundary for callers that used to write CAE fields locally.
 */
export const updateOrderCaeAction = async (orderId: string, data: unknown) => {
  const parsed = caeSchema.safeParse(data);
  if (!parsed.success) return { error: "Datos de facturación inválidos" };

  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }

  try {
    await apiFetch(`/sales/${orderId}`);
    return { success: true };
  } catch (error) {
    console.error("Error verifying fiscal sale:", error);
    return {
      error: apiErrorMessage(error, "Error al verificar la venta facturada"),
    };
  }
};

export const deleteOrderAction = async (orderId: string) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return { error: "No autorizado" };

  try {
    await apiFetch<void>(`/sales/${orderId}`, { method: "DELETE" });
    try {
      await pusherServer.trigger(`orders-${businessId}`, "orders-update", {});
    } catch {
      // Pusher is best-effort.
    }
    revalidateTag(CACHE_TAGS.SALES, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.STOCK, "max");
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true };
  } catch (error) {
    console.error("Error deleting sale:", error);
    return { error: apiErrorMessage(error, "Error al eliminar la venta") };
  }
};
