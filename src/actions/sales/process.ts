"use server";

import { revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { fail } from "@/lib/action-result";
import { assertWritePermission } from "@/lib/auth-gates";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { pusherServer } from "@/lib/pusher-server";
import { z } from "zod";

interface SaleProduct {
  id: string;
  code: string;
  description: string;
  price?: number;
  salePrice?: number;
  amount: number;
}

interface ProcessSaleInput {
  id?: string;
  total: number;
  totalWithDiscount?: number;
  seller: string;
  paidMethod?: string;
  secondPaidMethod?: string;
  totalSecondMethod?: number | null;
  discount?: number;
  clientId?: string;
  twoMethods?: boolean;
  products: SaleProduct[];
  clientIvaCondition?: string;
  clientDocumentNumber?: string;
  clientDocumentType?: "CUIT" | "DNI" | "";
  CAE?: {
    CAE: string;
    vencimiento: string;
    nroComprobante: number | string;
    qrData: string;
    ptoVenta?: number | string;
    fiscalSnapshotToken?: string;
  };
  billType?: string;
}

type ApiSale = {
  id: string;
  total: string;
  cash_movement_ids: string[];
};

type ApiSaleReturn = {
  id: string;
  total: string;
};

function saleItems(products: SaleProduct[]) {
  return products.map((product) => ({
    product_id: product.id,
    quantity: product.amount,
  }));
}

function salePayload(billState: ProcessSaleInput) {
  const isTwoMethods = Boolean(billState.twoMethods);
  const secondAmount = isTwoMethods
    ? Number(billState.totalSecondMethod) || 0
    : null;
  return {
    items: saleItems(billState.products),
    discount_percentage: Number(billState.discount) || 0,
    payment_method: billState.paidMethod || "Efectivo",
    second_payment_method: isTwoMethods
      ? billState.secondPaidMethod || null
      : null,
    second_amount: secondAmount,
    client_id: billState.clientId || null,
    seller: billState.seller || null,
    client_iva_condition: billState.clientIvaCondition || null,
    client_document_type:
      billState.clientDocumentType === "CUIT" ||
      billState.clientDocumentType === "DNI"
        ? billState.clientDocumentType
        : null,
    client_document_number: billState.clientDocumentNumber || null,
  };
}

function idempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `sale-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const processSaleAction = async (billState: ProcessSaleInput) => {
  try {
    const clientDocumentType = billState.clientDocumentType;
    if (
      clientDocumentType !== undefined &&
      clientDocumentType !== "" &&
      clientDocumentType !== "CUIT" &&
      clientDocumentType !== "DNI"
    ) {
      return { error: "Tipo de documento inválido" };
    }

    const session = await auth();
    if (!session?.user?.businessId) return { error: "No autorizado" };
    const permission = await assertWritePermission();
    if (!permission.success) return { error: permission.error };

    const sale = await apiFetch<ApiSale>("/sales", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey() },
      json: salePayload(billState),
    });

    try {
      await pusherServer.trigger(
        `orders-${session.user.businessId}`,
        "orders-update",
        {},
      );
    } catch {
      // Pusher is best-effort.
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.SALES, "max");
    return { success: true, orderId: sale.id };
  } catch (error) {
    console.error("Error processing sale:", error);
    return { error: apiErrorMessage(error, "Error al procesar la venta") };
  }
};

const returnInputSchema = z
  .object({
    orderId: z.string().min(1),
    items: z
      .array(
        z
          .object({
            productId: z.string().min(1),
            quantity: z.number().finite().positive(),
            refundAmount: z.number().finite().nonnegative(),
          })
          .strict(),
      )
      .min(1),
    reason: z.string().trim().min(1).max(500),
  })
  .strict();

export const processReturnAction = async (data: unknown) => {
  try {
    const session = await auth();
    const businessId = session?.user?.businessId;
    if (!businessId) return { error: "No autorizado" };
    const permission = await assertWritePermission();
    if (!permission.success) {
      return { error: permission.error, code: permission.code };
    }
    const parsed = returnInputSchema.safeParse(data);
    if (!parsed.success) return { error: "Datos de devolución inválidos" };
    const input = parsed.data;

    const sale = await apiFetch<{
      items: Array<{ id: string; product_id: string | null }>;
    }>(`/sales/${input.orderId}`);
    const itemByProduct = new Map(
      sale.items
        .filter((item) => item.product_id !== null)
        .map((item) => [item.product_id as string, item.id]),
    );
    const items = input.items.map((item) => {
      const orderItemId = itemByProduct.get(item.productId);
      if (!orderItemId) throw new Error("El producto no pertenece a la venta");
      return {
        order_item_id: orderItemId,
        quantity: item.quantity,
        refund_amount: item.refundAmount,
      };
    });

    const result = await apiFetch<ApiSaleReturn>(
      `/sales/${input.orderId}/returns`,
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey() },
        json: { items, reason: input.reason },
      },
    );

    try {
      await pusherServer.trigger(
        `orders-${businessId}`,
        "orders-update",
        {},
      );
    } catch {
      // Pusher is best-effort.
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.SALES, "max");
    return { success: true, returnId: result.id };
  } catch (error) {
    console.error("Error processing return:", error);
    return fail(apiErrorMessage(error, "Error al procesar la devolución"));
  }
};

export const updateOrderAction = async (
  orderId: string,
  updatedData: ProcessSaleInput,
) => {
  try {
    const session = await auth();
    if (!session?.user?.businessId) return { error: "No autorizado" };
    const permission = await assertWritePermission();
    if (!permission.success) {
      return { error: permission.error, code: permission.code };
    }

    const sale = await apiFetch<ApiSale>(`/sales/${orderId}`, {
      method: "PATCH",
      json: salePayload(updatedData),
    });

    try {
      await pusherServer.trigger(
        `orders-${session.user.businessId}`,
        "orders-update",
        {},
      );
    } catch {
      // Pusher is best-effort.
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.SALES, "max");
    return { success: true, orderId: sale.id };
  } catch (error) {
    console.error("Error updating sale:", error);
    return { error: apiErrorMessage(error, "Error al actualizar la venta") };
  }
};
