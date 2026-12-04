"use server";

import { auth } from "@/auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { fail } from "@/lib/action-result";
import { requireFeature } from "@/lib/auth-gates";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { pusherServer } from "@/lib/pusher-server";

interface BudgetProduct {
  id: string;
  code: string;
  description: string;
  price?: number;
  salePrice?: number;
  amount: number;
}

interface BudgetInput {
  total: number;
  totalWithDiscount?: number;
  seller: string;
  discount?: number;
  paidMethod?: string;
  clientId?: string;
  clientIvaCondition?: string;
  clientDocumentNumber?: string;
  products: BudgetProduct[];
}

type ApiQuotation = {
  id: string;
};

export const createBudgetAction = async (input: BudgetInput) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return { error: "No autorizado" };

  const featureCheck = await requireFeature("hasBudget");
  if (!featureCheck.success) {
    return {
      error:
        featureCheck.error ||
        "Esta funcionalidad no está disponible en tu plan actual.",
    };
  }

  try {
    const quotation = await apiFetch<ApiQuotation>("/quotations", {
      method: "POST",
      json: {
        items: input.products.map((product) => ({
          product_id: product.id,
          quantity: product.amount,
        })),
        discount_percentage: Number(input.discount) || 0,
        client_id: input.clientId || null,
        seller: input.seller || null,
        notes: null,
      },
    });

    try {
      await pusherServer.trigger(
        `orders-${businessId}`,
        "orders-update",
        {},
      );
    } catch {
      // Pusher is best-effort.
    }
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.SALES, "max");
    return { success: true, orderId: quotation.id };
  } catch (error) {
    console.error("Error creating budget:", error);
    return fail(apiErrorMessage(error, "Error al crear el presupuesto"));
  }
};
