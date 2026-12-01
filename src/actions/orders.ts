"use server";

import { auth } from "@/auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { assertWritePermission } from "@/lib/auth-gates";

type ApiUnpaidOrder = {
  id: string;
  date: string;
  total: string;
  status: string;
  paid_status: string;
  discount_percentage: string;
  discount_amount: string;
  seller: string | null;
  client_name: string | null;
  notes: string | null;
  items: Array<{
    id: string;
    product_id: string | null;
    code: string | null;
    description: string | null;
    price: string;
    quantity: string;
    sub_total: string;
  }>;
};

interface OrderProductInput {
  id: string;
  amount: number;
  price: number;
  code?: string;
  description?: string;
  brand?: string;
  category?: string;
  subCategory?: string;
  unit?: string;
}

interface OrderInput {
  businessId: string;
  client: { id: string };
  products: OrderProductInput[];
  date?: Date | string;
  total: number;
  status?: string;
  paidStatus?: string;
  seller?: string;
}

export const createOrder = async (order: OrderInput) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }

  try {
    const created = await apiFetch<{ id: string }>("/unpaid-orders", {
      method: "POST",
      json: {
        client_id: order.client.id,
        items: order.products.map((product) => ({
          product_id: product.id,
          quantity: product.amount,
        })),
        seller: order.seller || null,
      },
    });
    return { success: true, orderId: created.id };
  } catch (error) {
    console.error("Error creating order:", error);
    return { error: apiErrorMessage(error, "Error al crear la orden") };
  }
};

export const updateOrderStatus = async (
  orderId: string,
  newStatus: string,
) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }

  try {
    await apiFetch(`/unpaid-orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      json: { status: newStatus === "confirmado" ? "confirmado" : null },
    });
    return { success: true };
  } catch (error) {
    console.error("Error updating order status:", error);
    return { error: apiErrorMessage(error, "Error al actualizar el pedido") };
  }
};

export interface OrderPrintData {
  id: string;
  date: Date;
  total: number;
  discountPercentage: number;
  discountAmount: number;
  seller: string | null;
  status: string;
  paidStatus: string;
  paymentMethod: string | null;
  client: { name: string | null } | null;
  clientIvaCondition: string | null;
  clientDocumentNumber: string | null;
  items: Array<{
    id: string;
    productId: string | null;
    description: string | null;
    code: string | null;
    price: number;
    quantity: number;
    subTotal: number;
  }>;
}

export const getOrderForPrint = async (
  orderId: string,
): Promise<{ data?: OrderPrintData; error?: string }> => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  try {
    const order = await apiFetch<ApiUnpaidOrder>(
      `/unpaid-orders/${encodeURIComponent(orderId)}`,
    );
    return {
      data: {
        id: order.id,
        date: new Date(order.date),
        total: Number(order.total),
        discountPercentage: Number(order.discount_percentage),
        discountAmount: Number(order.discount_amount),
        seller: order.seller,
        status: order.status,
        paidStatus: order.paid_status,
        paymentMethod: null,
        client: order.client_name ? { name: order.client_name } : null,
        clientIvaCondition: null,
        clientDocumentNumber: null,
        items: order.items.map((item) => ({
          id: item.id,
          productId: item.product_id,
          description: item.description,
          code: item.code,
          price: Number(item.price),
          quantity: Number(item.quantity),
          subTotal: Number(item.sub_total),
        })),
      },
    };
  } catch (error) {
    console.error("Error fetching order for print:", error);
    return { error: apiErrorMessage(error, "Error al obtener el pedido") };
  }
};

export const updateOrderPaidStatus = async (
  orderId: string,
  newStatus: string,
) => {
  void orderId;
  void newStatus;
  return { error: "El estado de pago se actualiza registrando un pago" };
};
