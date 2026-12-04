"use server";

import { auth } from "../../auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { assertWritePermission } from "@/lib/auth-gates";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";

type ApiCashBox = { id: string; name: string; total: string };

/**
 * The API updates the cashbox total when /cash-movements is created. This
 * compatibility action intentionally avoids a second increment.
 */
export const updateBusinessBalance = async (amount: number) => {
  void amount;
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }
  return { success: true };
};

export const updateProductsStock = async (
  items: { id: string; amount: number }[],
) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }

  try {
    for (const item of items) {
      await apiFetch(`/products/${encodeURIComponent(item.id)}/stock-adjustments`, {
        method: "POST",
        json: { delta: -item.amount, reason: "Ajuste de venta" },
      });
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true };
  } catch (error) {
    console.error("Error updating products stock:", error);
    return {
      error: apiErrorMessage(error, "Error al actualizar stock de productos"),
    };
  }
};

/**
 * Ranking is maintained by API sale writes. Kept for callers that still invoke
 * the legacy post-sale hook.
 */
export const updateMonthlyRankingAction = async (
  items: { id: string; amount: number; salePrice: number }[],
) => {
  void items;
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  return { success: true };
};

interface SavedProduct {
  id: string;
  code: string;
  description: string;
  price: number;
  amount: number;
}

interface BillStateInput {
  total: number;
  totalWithDiscount?: number;
  seller: string;
  paidMethod: string;
  products: SavedProduct[];
}

export const saveOrderAction = async (billState: BillStateInput) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }

  try {
    const sale = await apiFetch<{ id: string }>("/sales", {
      method: "POST",
      headers: {
        "Idempotency-Key":
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `sale-${Date.now()}`,
      },
      json: {
        items: billState.products.map((product) => ({
          product_id: product.id,
          quantity: product.amount,
        })),
        discount_percentage: 0,
        payment_method: billState.paidMethod,
        seller: billState.seller,
      },
    });
    return { success: true, orderId: sale.id };
  } catch (error) {
    console.error("Error saving order:", error);
    return { error: apiErrorMessage(error, "Error al guardar la venta") };
  }
};

export const getBusinessBalanceAction = async () => {
  const session = await auth();
  if (!session?.user?.businessId) return 0;

  try {
    const cashboxes = await apiFetch<ApiCashBox[]>("/cashboxes");
    return cashboxes.reduce((total, cashbox) => total + Number(cashbox.total), 0);
  } catch (error) {
    console.error("Error fetching business balance:", error);
    return 0;
  }
};
