"use server";

import { auth } from "@/auth";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { ApiRequestError, apiErrorMessage, apiFetch } from "@/lib/api/client";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireFeature, assertWritePermission } from "@/lib/auth-gates";
import { pusherServer } from "@/lib/pusher-server";
import { MAX_WHOLE_PESO_AMOUNT, toPositiveWholePesos } from "@/lib/money";

interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

interface UnpaidOrderItem {
  productId: string;
  code?: string;
  description?: string;
  costPrice?: number;
  price: number;
  quantity: number;
  subTotal: number;
}

interface CreateUnpaidOrderInput {
  clientId: string;
  businessId: string;
  items: UnpaidOrderItem[];
  total: number;
  discount?: number;
  seller?: string;
  clientIvaCondition?: string;
  clientDocumentNumber?: string;
  notes?: string;
  status?: "confirmado" | "consignacion";
}

interface CancelUnpaidOrderInput {
  orderId: string;
  businessId: string;
}

interface UpdateOrderDiscountInput {
  orderId: string;
  discountPercentage: number;
  businessId: string;
}

export type LedgerStatus =
  | "all"
  | "inpago"
  | "pago"
  | "pagado"
  | "pendiente"
  | "consignacion"
  | "cancelado";

/** The business in the request is only a legacy consistency check, never an
 * authorization source. Server actions are public endpoints. */
const getAuthorizedBusinessId = async (requestedBusinessId?: string): Promise<string | null> => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId || (requestedBusinessId && requestedBusinessId !== businessId)) return null;
  return businessId;
};

export interface AccountLedgerOrder {
  id: string;
  date: Date;
  total: number;
  status: string;
  paidStatus: string;
  clientId: string | null;
  client: { id: string; name: string | null; balance: number } | null;
  notes: string | null;
}

export interface AccountLedgerPage {
  orders: AccountLedgerOrder[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface GetUnpaidOrdersInput {
  businessId: string;
  status?: LedgerStatus | string;
  orderId?: string;
  search?: string;
  limit?: number;
  cursor?: string | null;
}

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;

type ApiPageMeta = {
  next_cursor: string | null;
  has_more: boolean;
  limit: number;
  total?: number | null;
};

type ApiPage<T> = {
  data: T[];
  page: ApiPageMeta;
};

type ApiUnpaidOrderSummary = {
  id: string;
  date: string;
  total: string;
  status: string;
  paid_status: string;
  client_id: string | null;
  client_name: string | null;
  client_balance: string | null;
  notes: string | null;
  items_count: number;
};

type ApiUnpaidOrderItem = {
  id: string;
  product_id: string | null;
  code: string | null;
  description: string | null;
  cost_price: string;
  price: string;
  quantity: string;
  sub_total: string;
  added_at: string;
};

type ApiUnpaidPayment = {
  movement_id: string;
  payment_voucher_id: string | null;
  voucher_status: string | null;
  amount: string;
  payment_method: string | null;
  bill_type: string | null;
  date: string;
};

type ApiUnpaidOrder = ApiUnpaidOrderSummary & {
  discount_percentage: string;
  discount_amount: string;
  seller: string | null;
  paid_amount: string;
  remaining: string;
  fiscal_pending: boolean;
  items: ApiUnpaidOrderItem[];
  payments: ApiUnpaidPayment[];
};

type ApiUnpaidPaymentResult = {
  movement_id: string;
  payment_voucher_id: string | null;
  voucher_status: string | null;
  amount: string;
  remaining: string;
  order_paid_status: string;
  fiscal_pending: boolean;
};

const mapOrderSummary = (order: ApiUnpaidOrderSummary): AccountLedgerOrder => ({
  id: order.id,
  date: new Date(order.date),
  total: Number(order.total),
  status: order.status,
  paidStatus: order.paid_status,
  clientId: order.client_id,
  client: order.client_id
    ? {
        id: order.client_id,
        name: order.client_name,
        balance: Number(order.client_balance ?? 0),
      }
    : null,
  notes: order.notes,
});

/** Compatibility shape for callers that previously received the Prisma order
 * (detail page retry path, legacy client selection helpers). */
const mapOrderDetail = (order: ApiUnpaidOrder) => ({
  ...mapOrderSummary(order),
  discountPercentage: Number(order.discount_percentage),
  discountAmount: Number(order.discount_amount),
  seller: order.seller,
  paidAmount: Number(order.paid_amount),
  remaining: Number(order.remaining),
  fiscalPending: order.fiscal_pending,
  items: order.items.map((item) => ({
    id: item.id,
    productId: item.product_id,
    code: item.code,
    description: item.description,
    costPrice: Number(item.cost_price),
    price: Number(item.price),
    quantity: Number(item.quantity),
    subTotal: Number(item.sub_total),
    addedAt: new Date(item.added_at),
  })),
  cashMovements: order.payments.map((payment) => ({
    id: payment.movement_id,
    date: new Date(payment.date),
    total: Number(payment.amount),
    paidMethod: payment.payment_method,
    paymentVoucher: payment.payment_voucher_id
      ? { status: payment.voucher_status ?? "MISSING", billType: payment.bill_type }
      : null,
  })),
});

const addItemsToOrderSchema = z.object({
  orderId: z.string(),
  businessId: z.string(),
  // Modal de origen: define la feature que debe estar habilitada para agregar
  // ítems, de modo que coincida con la de "crear nueva orden".
  mode: z.enum(["unpaid", "budget"]).optional(),
  items: z.array(
    z.object({
      productId: z.string(),
      code: z.string().optional(),
      description: z.string().optional(),
      costPrice: z.number().optional(),
      price: z.number(),
      quantity: z.number(),
      subTotal: z.number(),
    })
  ),
});

const updateOrderItemSchema = z.object({
  itemId: z.string(),
  orderId: z.string(),
  quantity: z.number().min(0.01).optional(),
  price: z.number().min(0).optional(),
});

const removeOrderItemSchema = z.object({
  itemId: z.string(),
  orderId: z.string(),
});

const updateOrderDiscountSchema = z.object({
  orderId: z.string().min(1),
  discountPercentage: z.number().min(0).max(100),
  businessId: z.string().min(1),
});

const refreshOrders = (businessId: string, stock = false) => {
  revalidateTag(CACHE_TAGS.ORDERS, "max");
  revalidateTag(CACHE_TAGS.CLIENTS, "max");
  if (stock) revalidateTag(CACHE_TAGS.STOCK, "max");
  try {
    void pusherServer
      .trigger(`orders-${businessId}`, "orders-update", {})
      .catch(() => undefined);
  } catch {
    // Pusher is best-effort.
  }
};

export const createUnpaidOrder = async (input: CreateUnpaidOrderInput): Promise<ActionResult> => {
  try {
    const featureResult = await requireFeature("hasClientLedger");
    if (!featureResult.success) return { success: false, error: featureResult.error };

    const session = await auth();
    const businessId = session?.user?.businessId;
    if (!businessId) return { success: false, error: "No autorizado" };
    if (input.businessId && input.businessId !== businessId) {
      return { success: false, error: "No autorizado" };
    }

    const order = await apiFetch<ApiUnpaidOrder>("/unpaid-orders", {
      method: "POST",
      json: {
        client_id: input.clientId,
        items: input.items.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        })),
        discount_percentage: Number(input.discount) || 0,
        notes: input.notes?.trim() ? input.notes.trim() : null,
        seller: input.seller || null,
        status: input.status || "confirmado",
      },
    });

    refreshOrders(businessId, true);
    return { success: true, data: mapOrderDetail(order) };
  } catch (error) {
    console.error("Error creating unpaid order:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al crear la orden"),
    };
  }
};

type PaymentRegistrationErrorCode =
  | "ORDER_NOT_FOUND"
  | "INVALID_BALANCE"
  | "OVERPAYMENT"
  | "IDEMPOTENCY_CONFLICT";

const PAYMENT_REGISTRATION_ERROR_MESSAGES: Record<PaymentRegistrationErrorCode, string> = {
  ORDER_NOT_FOUND: "Orden no encontrada",
  INVALID_BALANCE: "El saldo de la orden no es válido",
  OVERPAYMENT: "El pago no puede exceder el saldo pendiente",
  IDEMPOTENCY_CONFLICT: "La clave de confirmación ya fue utilizada para otro pago",
};

function paymentRegistrationErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "No se pudo registrar el pago. Intente nuevamente.";
  }
  if (error.status === 401) return "No autorizado";
  if (error.code === "IDEMPOTENCY_CONFLICT" || /idempotencia/i.test(error.message)) {
    return PAYMENT_REGISTRATION_ERROR_MESSAGES.IDEMPOTENCY_CONFLICT;
  }
  if (error.status === 404) return PAYMENT_REGISTRATION_ERROR_MESSAGES.ORDER_NOT_FOUND;
  if (/supera el saldo|no tiene saldo pendiente/i.test(error.message)) {
    return PAYMENT_REGISTRATION_ERROR_MESSAGES.OVERPAYMENT;
  }
  if (/punto de venta/i.test(error.message)) return "Seleccione un punto de venta configurado";
  return error.message;
}

export const registerPayment = async (input: unknown): Promise<ActionResult> => {
  try {
    const parsedInput = z.object({
      orderId: z.string().min(1),
      idempotencyKey: z.string().uuid(),
      amount: z.number().finite().positive(),
      paymentMethod: z.string().min(1),
      businessId: z.string().min(1),
      billType: z.enum(["Factura A", "Factura B", "Factura C", "Remito"]),
      ptoVenta: z.number().int().positive().optional(),
    }).strict().safeParse(input);
    if (!parsedInput.success) {
      const billTypeInvalid = parsedInput.error.issues.some((issue) => issue.path[0] === "billType");
      return {
        success: false,
        error: billTypeInvalid
          ? "Seleccione Factura A, Factura B o Factura C"
          : "Los datos del pago no son válidos",
      };
    }
    const paymentInput = parsedInput.data;
    const isRemito = paymentInput.billType === "Remito";
    if (isRemito && paymentInput.ptoVenta !== undefined) {
      return { success: false, error: "Los datos del pago no son válidos" };
    }
    if (!isRemito && (!Number.isSafeInteger(paymentInput.ptoVenta) || (paymentInput.ptoVenta ?? 0) <= 0)) {
      return { success: false, error: "Seleccione un punto de venta configurado" };
    }
    const paymentPesos = toPositiveWholePesos(paymentInput.amount);
    if (paymentPesos === null) {
      return { success: false, error: "Los datos del pago no son válidos" };
    }
    if (paymentPesos > MAX_WHOLE_PESO_AMOUNT) {
      return { success: false, error: "El importe del pago supera el máximo permitido" };
    }

    const businessId = await getAuthorizedBusinessId(paymentInput.businessId);
    if (!businessId) return { success: false, error: "No autorizado" };

    const permission = await assertWritePermission();
    if (!permission.success) {
      return { success: false, error: permission.error, code: permission.code };
    }

    const payment = await apiFetch<ApiUnpaidPaymentResult>(
      `/unpaid-orders/${encodeURIComponent(paymentInput.orderId)}/payments`,
      {
        method: "POST",
        headers: { "Idempotency-Key": paymentInput.idempotencyKey },
        json: {
          amount: paymentPesos,
          payment_method: paymentInput.paymentMethod,
          bill_type: paymentInput.billType,
          ...(!isRemito ? { pto_venta: paymentInput.ptoVenta } : {}),
        },
      },
    );

    const voucherStatus = payment.voucher_status ?? "MISSING";
    const outcome: Record<string, unknown> = {
      paymentRecorded: true,
      voucherStatus,
      ...(voucherStatus === "UNKNOWN" ? { reconciliationRequired: true } : {}),
    };

    try {
      await pusherServer.trigger(`movements-${businessId}`, "new-movement", {
        id: payment.movement_id,
        total: Number(payment.amount),
        orderId: paymentInput.orderId,
      });
    } catch {
      // Pusher is best-effort.
    }
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.CLIENTS, "max");
    revalidateTag(CACHE_TAGS.CASHBOX, "max");

    return { success: true, data: outcome };
  } catch (error) {
    console.error("[registerPayment] registration failed", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return { success: false, error: paymentRegistrationErrorMessage(error) };
  }
};

export const cancelUnpaidOrder = async (input: CancelUnpaidOrderInput): Promise<ActionResult> => {
  try {
    const businessId = await getAuthorizedBusinessId(input.businessId);
    if (!businessId) return { success: false, error: "No autorizado" };

    const permission = await assertWritePermission();
    if (!permission.success) {
      return { success: false, error: permission.error, code: permission.code };
    }

    await apiFetch<void>(`/unpaid-orders/${encodeURIComponent(input.orderId)}/cancel`, {
      method: "POST",
    });

    refreshOrders(businessId, true);
    return { success: true };
  } catch (error) {
    console.error("Error canceling unpaid order:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al cancelar la orden"),
    };
  }
};

export const updateOrderDiscount = async (input: UpdateOrderDiscountInput): Promise<ActionResult> => {
  try {
    const validatedInput = updateOrderDiscountSchema.parse(input);
    const businessId = await getAuthorizedBusinessId(validatedInput.businessId);
    if (!businessId) return { success: false, error: "No autorizado" };

    const permission = await assertWritePermission();
    if (!permission.success) {
      return { success: false, error: permission.error, code: permission.code };
    }

    const order = await apiFetch<ApiUnpaidOrder>(
      `/unpaid-orders/${encodeURIComponent(validatedInput.orderId)}/discount`,
      {
        method: "PATCH",
        json: { discount_percentage: validatedInput.discountPercentage },
      },
    );

    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.CLIENTS, "max");

    return {
      success: true,
      data: {
        newTotal: Number(order.total),
        newDiscountAmount: Number(order.discount_amount),
      },
    };
  } catch (error) {
    console.error("Error updating order discount:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al actualizar el descuento"),
    };
  }
};

export const getUnpaidOrders = async (input: GetUnpaidOrdersInput): Promise<ActionResult> => {
  try {
    const featureResult = await requireFeature("hasClientLedger");
    if (!featureResult.success) return { success: false, error: featureResult.error };

    const session = await auth();
    const businessId = session?.user?.businessId;
    if (!businessId) return { success: false, error: "No autorizado" };

    if (input.orderId) {
      try {
        const order = await apiFetch<ApiUnpaidOrder>(
          `/unpaid-orders/${encodeURIComponent(input.orderId)}`,
        );
        return { success: true, data: [mapOrderDetail(order)] };
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 404) {
          return { success: true, data: [] };
        }
        throw error;
      }
    }

    const status = input.status || "inpago";
    // Older callers omitted every pagination field and consumed the raw
    // array. Keep that response shape while all explicit ledger requests
    // use the paginated envelope.
    const legacyArrayResponse = input.status === undefined &&
      input.limit === undefined && input.cursor === undefined;
    // These tabs are intentionally not client-configurable. In particular,
    // do not let a large (or small) limit turn the fixed-size tabs into an
    // unbounded/arbitrary batch API.
    const isFixedTab = status === "pendiente" || status === "inpago";
    const requestedLimit = input.limit ?? DEFAULT_PAGE_SIZE;
    const normalizedLimit = Number.isFinite(requestedLimit) ? Math.floor(requestedLimit) : DEFAULT_PAGE_SIZE;
    const limit = isFixedTab
      ? MAX_PAGE_SIZE
      : Math.min(Math.max(normalizedLimit, 1), MAX_PAGE_SIZE);

    const params = new URLSearchParams();
    if (input.status !== undefined) params.set("status", status);
    const search = input.search?.trim() || "";
    if (search) params.set("search", search);
    params.set("limit", String(limit));
    if (input.cursor) params.set("cursor", input.cursor);

    const page = await apiFetch<ApiPage<ApiUnpaidOrderSummary>>(
      `/unpaid-orders?${params.toString()}`,
    );
    const orders = page.data.map(mapOrderSummary);

    if (legacyArrayResponse) return { success: true, data: orders };
    return {
      success: true,
      data: {
        orders,
        nextCursor: page.page.next_cursor,
        hasMore: page.page.has_more,
      },
    };
  } catch (error) {
    console.error("Error getting unpaid orders:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al obtener las órdenes"),
    };
  }
};

export const getClientUnpaidOrders = async (clientId: string, legacyBusinessId?: string): Promise<ActionResult<{ id: string; total: number; date: Date; itemsCount: number; status: string; paidStatus: string }[]>> => {
  try {
    const businessId = await getAuthorizedBusinessId(legacyBusinessId);
    if (!businessId) return { success: false, error: "No autorizado" };

    const orders = await apiFetch<Array<{
      id: string;
      total: string;
      date: string;
      items_count: number;
      status: string;
      paid_status: string;
    }>>(`/clients/${encodeURIComponent(clientId)}/unpaid-orders`);

    return {
      success: true,
      data: orders.map((order) => ({
        id: order.id,
        total: Number(order.total),
        date: new Date(order.date),
        itemsCount: order.items_count,
        status: order.status,
        paidStatus: order.paid_status,
      })),
    };
  } catch (error) {
    console.error("Error getting client unpaid orders:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al obtener las órdenes"),
    };
  }
};

/** Legacy ClientSelectionModal contract; the optional businessId is only a
 * consistency check and is never an authorization source. */
export const getClientUnpaidOrder = async (clientId: string, legacyBusinessId?: string): Promise<ActionResult<unknown | null>> => {
  try {
    const businessId = await getAuthorizedBusinessId(legacyBusinessId);
    if (!businessId) return { success: false, error: "No autorizado" };

    const orders = await apiFetch<Array<{ id: string }>>(
      `/clients/${encodeURIComponent(clientId)}/unpaid-orders`,
    );
    const firstOrder = orders[0];
    if (!firstOrder) return { success: true, data: null };

    const order = await apiFetch<ApiUnpaidOrder>(
      `/unpaid-orders/${encodeURIComponent(firstOrder.id)}`,
    );
    return { success: true, data: mapOrderDetail(order) };
  } catch (error) {
    console.error("Error getting client unpaid order:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al obtener la orden"),
    };
  }
};

export const addItemsToOrder = async (input: z.infer<typeof addItemsToOrderSchema>): Promise<ActionResult> => {
  try {
    const validatedInput = addItemsToOrderSchema.parse(input);
    const businessId = await getAuthorizedBusinessId(validatedInput.businessId);
    if (!businessId) return { success: false, error: "No autorizado" };
    const permission = await assertWritePermission();
    if (!permission.success) {
      return { success: false, error: permission.error, code: permission.code };
    }

    // La funcionalidad debe estar habilitada en el plan tanto para crear como
    // para agregar ítems. Si viene el modo del modal, usamos su feature para
    // que "agregar a existente" y "crear nueva" queden bloqueados juntos.
    const requiredFeature = validatedInput.mode === "budget" ? "hasBudget" : "hasClientLedger";
    const featureCheck = await requireFeature(requiredFeature, permission.data);
    if (!featureCheck.success) {
      return {
        success: false,
        error: featureCheck.error || "Esta funcionalidad no está disponible en tu plan actual.",
      };
    }

    await apiFetch<ApiUnpaidOrder>(
      `/unpaid-orders/${encodeURIComponent(validatedInput.orderId)}/items`,
      {
        method: "POST",
        json: {
          items: validatedInput.items.map((item) => ({
            product_id: item.productId,
            quantity: item.quantity,
          })),
        },
      },
    );

    refreshOrders(businessId, true);
    return { success: true };
  } catch (error) {
    console.error("Error adding items to order:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al agregar items a la orden"),
    };
  }
};

export const updateOrderItem = async (input: z.infer<typeof updateOrderItemSchema>): Promise<ActionResult> => {
  try {
    const validatedInput = updateOrderItemSchema.parse(input);
    const session = await auth();
    const businessId = session?.user?.businessId;
    if (!businessId) return { success: false, error: "No autorizado" };
    const permission = await assertWritePermission();
    if (!permission.success) {
      return { success: false, error: permission.error, code: permission.code };
    }

    await apiFetch<ApiUnpaidOrder>(
      `/unpaid-orders/${encodeURIComponent(validatedInput.orderId)}/items/${encodeURIComponent(validatedInput.itemId)}`,
      {
        method: "PATCH",
        json: {
          ...(validatedInput.quantity !== undefined
            ? { quantity: validatedInput.quantity }
            : {}),
          ...(validatedInput.price !== undefined
            ? { price: validatedInput.price }
            : {}),
        },
      },
    );

    refreshOrders(businessId, true);
    return { success: true };
  } catch (error) {
    console.error("Error updating order item:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al actualizar el item"),
    };
  }
};

export const removeOrderItem = async (input: z.infer<typeof removeOrderItemSchema>): Promise<ActionResult> => {
  try {
    const validatedInput = removeOrderItemSchema.parse(input);
    const session = await auth();
    const businessId = session?.user?.businessId;
    if (!businessId) return { success: false, error: "No autorizado" };

    const permission = await assertWritePermission();
    if (!permission.success) {
      return { success: false, error: permission.error, code: permission.code };
    }

    await apiFetch<ApiUnpaidOrder>(
      `/unpaid-orders/${encodeURIComponent(validatedInput.orderId)}/items/${encodeURIComponent(validatedInput.itemId)}`,
      { method: "DELETE" },
    );

    refreshOrders(businessId, true);
    return { success: true };
  } catch (error) {
    console.error("Error removing order item:", {
      errorType: error instanceof Error ? "Error" : "NonError",
      status: error instanceof ApiRequestError ? error.status : undefined,
    });
    return {
      success: false,
      error: apiErrorMessage(error, "Error al eliminar el item"),
    };
  }
};
