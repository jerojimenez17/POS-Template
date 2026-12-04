import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";
import type BillState from "@/models/BillState";
import { fail, type ActionResult } from "@/lib/action-result";
import type { Order, OrderItem, OrderUpdateType } from "@/types/domain";
import { parseCAE } from "@/lib/cae";
import { normalizeHistoricalDocumentType } from "@/lib/print/receipt-data";
import type { SalesQueryInput } from "@/schemas/sales-query";
import { mapApiSaleToBillState, type ApiSale } from "@/lib/sales/map-api-sale";
import { getRecoveredSalesBillType } from "@/services/sales-document-classification";
import { CREDIT_NOTE_NON_ACTIONABLE_MESSAGE, getFiscalDiagnosticLogFields, normalizeAuthorizedFiscalSnapshot, normalizeSaleFiscalMetadata, type SaleFiscalContext, type SaleFiscalDiagnostic, type SaleFiscalRecovery } from "@/services/afip/credit-note";

type OrderWithItems = Order & { items: OrderItem[] };

export function mapOrderToBillState(order: OrderWithItems & Record<string, unknown>): BillState {
  const metadata = order as OrderWithItems & {
    billType?: string; afipVoucherType?: number; invoiceNumber?: number; invoicePointOfSale?: number; invoiceIssuedAt?: Date; fiscalSnapshot?: unknown; sellerName?: string;
    saleReturns?: Array<Record<string, unknown>>; returns?: Array<Record<string, unknown>>;
  };
  const returnRows = metadata.saleReturns ?? metadata.returns;
  const resolvedBillType = getRecoveredSalesBillType({
    billType: metadata.billType,
    afipVoucherType: metadata.afipVoucherType,
    CAE: order.CAE,
  });
  const legacyDocument = order.clientDocumentNumber || "";
  // Legacy rows did not store the selected type: retain the documented length fallback.
  const clientDocumentType = normalizeHistoricalDocumentType(order.clientDocumentType, legacyDocument) || undefined;
  const persistedOrder = order as unknown as Record<string, unknown>;
  const fiscalInput: Record<string, unknown> = { cae: order.CAE };
  for (const field of ["billType", "afipVoucherType", "invoiceNumber", "invoicePointOfSale"] as const) {
    if (Object.prototype.hasOwnProperty.call(persistedOrder, field)) {
      fiscalInput[field] = persistedOrder[field];
    }
  }
  const fiscalResult = normalizeSaleFiscalMetadata(fiscalInput);
  const normalizedFiscal = fiscalResult.status === "VALID" ? fiscalResult.metadata : undefined;
  const fiscalSnapshot = normalizedFiscal ? normalizeAuthorizedFiscalSnapshot(metadata.fiscalSnapshot, {
    billType: normalizedFiscal.billType,
    afipVoucherType: normalizedFiscal.originalAfipVoucherType,
    total: order.total,
  }) : undefined;
  const fiscalReturn = returnRows?.find((candidate) => candidate.kind === "CREDIT_NOTE"
    || candidate.creditNoteAfipType != null || typeof candidate.creditNoteCAE === "string");
  const creditNoteStatus = fiscalReturn && ["PENDING", "AUTHORIZED", "REJECTED"].includes(String(fiscalReturn.status))
    ? {
      status: fiscalReturn.status as "PENDING" | "AUTHORIZED" | "REJECTED",
      canFinalizeLocally: fiscalReturn.status === "PENDING"
        && typeof fiscalReturn.creditNoteCAE === "string" && /^\d{14}$/.test(fiscalReturn.creditNoteCAE)
        && typeof fiscalReturn.creditNoteNumber === "number" && Number.isInteger(fiscalReturn.creditNoteNumber) && fiscalReturn.creditNoteNumber > 0
        && typeof fiscalReturn.creditNotePointOfSale === "number" && Number.isInteger(fiscalReturn.creditNotePointOfSale) && fiscalReturn.creditNotePointOfSale > 0,
    } : null;
  const hasCompleteContent = order.total > 0 && order.items.length > 0 && order.items.every((item) => !!item.productId && item.quantity > 0);
  const fiscalContext: SaleFiscalContext | undefined = normalizedFiscal ? {
    orderId: order.id,
    billType: normalizedFiscal.billType,
    originalAfipVoucherType: normalizedFiscal.originalAfipVoucherType,
    originalCAE: normalizedFiscal.originalCAE,
    invoiceNumber: normalizedFiscal.invoiceNumber,
    invoicePointOfSale: normalizedFiscal.invoicePointOfSale,
    total: order.total,
    products: order.items.map((item) => ({ id: item.productId || item.id, description: item.description || "", amount: item.quantity, salePrice: item.price })),
    creditNote: creditNoteStatus,
    eligibleForFullCreditNote: creditNoteStatus?.status !== "AUTHORIZED" && hasCompleteContent && order.total > 0 && !!fiscalSnapshot,
  } : undefined;
  const diagnostic: SaleFiscalDiagnostic | undefined = fiscalResult.status === "INVALID_OR_INCOMPLETE"
    ? { status: "INVALID_OR_INCOMPLETE", reason: fiscalResult.reason, message: diagnosticMessage(fiscalResult.reason) }
    : normalizedFiscal && creditNoteStatus?.status === "AUTHORIZED"
      ? { status: "INELIGIBLE", reason: "ALREADY_AUTHORIZED", message: "La venta ya tiene una Nota de Crédito autorizada." }
         : normalizedFiscal && !hasCompleteContent
         ? { status: "INELIGIBLE", reason: "SALE_CONTENT_INCOMPLETE", message: "La venta no tiene un detalle completo para ofrecer una Nota de Crédito." }
         : normalizedFiscal && !fiscalSnapshot
           ? { status: "INELIGIBLE", reason: "FISCAL_SNAPSHOT_MISSING", message: "No se puede emitir la Nota de Crédito porque no está disponible el desglose fiscal original. Consulte/recupere el comprobante en ARCA." }
         : undefined;
  const recovery: SaleFiscalRecovery | undefined = fiscalResult.status === "INVALID_OR_INCOMPLETE" && fiscalResult.canCompleteFromUser && fiscalResult.missingFields
    ? {
      orderId: order.id,
      missingFields: fiscalResult.missingFields,
      known: {
        ...(metadata.billType && typeof metadata.billType === "string" ? { billType: metadata.billType as SaleFiscalRecovery["known"]["billType"] } : {}),
        ...(typeof metadata.invoiceNumber === "number" ? { invoiceNumber: metadata.invoiceNumber } : {}),
        ...(typeof metadata.invoicePointOfSale === "number" ? { invoicePointOfSale: metadata.invoicePointOfSale } : {}),
      },
      total: order.total,
      products: order.items.map((item) => ({ id: item.productId || item.id, description: item.description || "", amount: item.quantity, salePrice: item.price })),
      creditNoteStatus: creditNoteStatus?.status ?? null,
    }
    : undefined;
  if (fiscalResult.status === "INVALID_OR_INCOMPLETE") logFiscalDiagnostic(order, fiscalResult, {
    billType: metadata.billType,
    afipVoucherType: metadata.afipVoucherType,
    invoiceNumber: metadata.invoiceNumber,
    invoicePointOfSale: metadata.invoicePointOfSale,
    cae: order.CAE,
  });

  return {
    id: order.id,
    products: order.items.map((item) => ({
      id: item.productId || item.id,
      cartRowId: crypto.randomUUID(),
      code: item.code || "",
      codebar: "",
      description: item.description || "",
      price: item.costPrice,
      salePrice: item.price,
      amount: item.quantity,
      unit: "unidades",
      // Remaining fields to satisfy Product type
      brand: "",
      subCategory: "",
      gain: 0,
      suplier: { id: "", name: "", email: "", phone: "", discount: 0, iva: 0, gain: 0, creation_date: new Date() },
      client_bonus: 0,
      image: "",
      imageName: "",
      images: [],
      last_update: new Date(),
      creation_date: new Date(),
      category: "",
      catalog: true,
      details: "",
    })),
    total: order.total + order.discountAmount,
    totalWithDiscount: order.total,
    client: order.client?.name || undefined,
    clientId: order.clientId || undefined,
    seller: order.seller || "",
    sellerName: metadata.sellerName,
    discount: order.discountPercentage,
    date: order.date,
    typeDocument: clientDocumentType || "",
    documentNumber: legacyDocument ? Number(legacyDocument) : 0,
    secondPaidMethod: order.paymentMethod2 || undefined,
    totalSecondMethod: order.totalMethod2 || undefined,
    IVACondition: order.clientIvaCondition || "Consumidor Final",
    clientIvaCondition: order.clientIvaCondition || undefined,
    clientDocumentNumber: order.clientDocumentNumber || undefined,
    clientDocumentType,
    CAE: parseCAE(order.CAE),
    ptoVenta: normalizedFiscal?.invoicePointOfSale,
    billType: resolvedBillType,
    originalVoucher: normalizedFiscal
      ? { billType: normalizedFiscal.billType, afipVoucherType: normalizedFiscal.originalAfipVoucherType, number: normalizedFiscal.invoiceNumber, pointOfSale: normalizedFiscal.invoicePointOfSale, issuedAt: metadata.invoiceIssuedAt ?? undefined }
      : undefined,
    creditNote: (() => {
      const item = returnRows?.find((candidate) => candidate.kind === "CREDIT_NOTE"
        || candidate.creditNoteAfipType != null || typeof candidate.creditNoteCAE === "string");
      if (!item || !["PENDING", "AUTHORIZED", "REJECTED"].includes(String(item.status)) || typeof item.originalNumber !== "number" || typeof item.originalPointOfSale !== "number") return undefined;
      return {
        status: item.status as "PENDING" | "AUTHORIZED" | "REJECTED",
        ...(item.status === "PENDING" && typeof item.creditNoteCAE === "string" && /^\d{14}$/.test(item.creditNoteCAE)
          && typeof item.creditNoteNumber === "number" && Number.isInteger(item.creditNoteNumber) && item.creditNoteNumber > 0
          && typeof item.creditNotePointOfSale === "number" && Number.isInteger(item.creditNotePointOfSale) && item.creditNotePointOfSale > 0
          ? { canFinalizeLocally: true }
          : {}),
        billType: item.creditNoteBillType as "Nota de Crédito A" | "Nota de Crédito B" | "Nota de Crédito C" | undefined,
        afipVoucherType: item.creditNoteAfipType as 3 | 8 | 13 | undefined,
         ...(typeof item.creditNoteCAE === "string" && /^\d{14}$/.test(item.creditNoteCAE.trim())
           ? { cae: item.creditNoteCAE.trim() }
           : {}),
        number: typeof item.creditNoteNumber === "number" ? item.creditNoteNumber : undefined,
        pointOfSale: typeof item.creditNotePointOfSale === "number" ? item.creditNotePointOfSale : undefined,
        originalBillType: item.originalVoucherType === 1 ? "Factura A" : item.originalVoucherType === 11 ? "Factura C" : "Factura B",
         originalCae: typeof item.originalCAE === "string" && /^\d{14}$/.test(item.originalCAE.trim())
           ? item.originalCAE.trim()
           : (normalizedFiscal?.originalCAE ?? ""),
        originalAfipVoucherType: item.originalVoucherType as 1 | 6 | 11 | undefined,
        originalNumber: item.originalNumber,
        originalPointOfSale: item.originalPointOfSale,
      };
    })(),
    twoMethods: !!order.paymentMethod2 && order.totalMethod2 !== null && order.totalMethod2 > 0,
    paidMethod: order.paymentMethod || "Efectivo",
    ...(fiscalContext ? { fiscalContext } : {}),
    ...(diagnostic ? { fiscalDiagnostic: diagnostic } : {}),
    ...(recovery ? { creditNoteRecovery: recovery } : {}),
  };
}

function diagnosticMessage(reason: "CAE_INVALID" | "FISCAL_FIELDS_INCOMPLETE" | "FISCAL_TYPE_CONFLICT" | "FISCAL_TYPE_UNSUPPORTED"): string {
  switch (reason) {
    case "CAE_INVALID": return CREDIT_NOTE_NON_ACTIONABLE_MESSAGE;
    case "FISCAL_FIELDS_INCOMPLETE": return "Los datos fiscales de la venta están incompletos y no permiten ofrecer una Nota de Crédito. Revisá los datos fiscales.";
    case "FISCAL_TYPE_CONFLICT": return CREDIT_NOTE_NON_ACTIONABLE_MESSAGE;
    case "FISCAL_TYPE_UNSUPPORTED": return "El tipo de comprobante de la venta no permite ofrecer una Nota de Crédito.";
  }
}

function logFiscalDiagnostic(
  order: OrderWithItems & Record<string, unknown>,
  result: Extract<ReturnType<typeof normalizeSaleFiscalMetadata>, { status: "INVALID_OR_INCOMPLETE" }>,
  fiscalInput: Record<string, unknown>,
): void {
  const value = order as unknown as Record<string, unknown>;
  const fields = getFiscalDiagnosticLogFields(fiscalInput, result);
  console.info({
    event: "credit_note_eligibility_diagnostic",
    orderId: order.id,
    businessId: typeof value.businessId === "string" ? value.businessId : "unknown",
    status: result.status,
    reason: result.reason,
    ...fields,
  });
}

interface DailyReportData {
  totalSales: number;
  totalDiscounts: number;
  totalReturns: number;
  netTotal: number;
  fiscalSales: number;
  fiscalOrderCount: number;
  remitoSales: number;
  remitoOrderCount: number;
  orderCount: number;
  returnCount: number;
  paymentMethods: Record<string, number>;
  stockMovementCount: number;
  stockActivity: {
    outs: Array<{ productId: string; code: string; description: string; quantity: number }>;
    ins: Array<{ productId: string; code: string; description: string; quantity: number }>;
  };
}

type ApiReportTotals = {
  order_count: number;
  return_count: number;
  total_sales: string;
  total_discounts: string;
  total_returns: string;
  net_total: string;
  fiscal_sales: string;
  fiscal_order_count: number;
  remito_sales: string;
  remito_order_count: number;
  payment_methods: Record<string, string>;
  stock_movement_count: number;
  stock_activity: {
    outs: Array<{ product_id: string; code: string | null; description: string | null; quantity: string }>;
    ins: Array<{ product_id: string; code: string | null; description: string | null; quantity: string }>;
  };
};

function localDateString(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mapReportTotals(report: ApiReportTotals): DailyReportData {
  return {
    totalSales: Number(report.total_sales),
    totalDiscounts: Number(report.total_discounts),
    totalReturns: Number(report.total_returns),
    netTotal: Number(report.net_total),
    fiscalSales: Number(report.fiscal_sales),
    fiscalOrderCount: report.fiscal_order_count,
    remitoSales: Number(report.remito_sales),
    remitoOrderCount: report.remito_order_count,
    orderCount: report.order_count,
    returnCount: report.return_count,
    paymentMethods: Object.fromEntries(
      Object.entries(report.payment_methods).map(([key, value]) => [key, Number(value)]),
    ),
    stockMovementCount: report.stock_movement_count,
    stockActivity: {
      outs: report.stock_activity.outs.map((item) => ({
        productId: item.product_id,
        code: item.code || "",
        description: item.description || "Producto eliminado",
        quantity: Number(item.quantity),
      })),
      ins: report.stock_activity.ins.map((item) => ({
        productId: item.product_id,
        code: item.code || "",
        description: item.description || "Producto eliminado",
        quantity: Number(item.quantity),
      })),
    },
  };
}

export const getDailyReportAction = async (
  startDate: Date,
  endDate?: Date,
): Promise<ActionResult<DailyReportData>> => {
  const session = await auth();
  if (!session) return fail("No autorizado", "UNAUTHENTICATED");
  if (!session.user.businessId) {
    return fail("Tu sesi?n no tiene un negocio asignado", "FORBIDDEN");
  }

  try {
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : new Date(startDate);
    const sameDay = localDateString(start) === localDateString(end);
    const path = sameDay
      ? `/reports/daily?date=${localDateString(start)}`
      : `/reports/period?from=${localDateString(start)}&to=${localDateString(end)}`;
    const report = await apiFetch<ApiReportTotals>(path);
    return { success: true, data: mapReportTotals(report) };
  } catch (error) {
    console.error("Daily report query failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return fail("Error al generar el reporte");
  }
};

export interface GetSalesResult {
  sales: BillState[];
  nextCursor: string | null;
  error?: string;
}

export const getSalesAction = async (params?: SalesQueryInput): Promise<GetSalesResult> => {
  const { getSalesAction: getSalesPageAction } = await import("./get-sales");
  return getSalesPageAction({
    cursor: params?.cursor,
    take: params?.take,
    filters: {
      documentTypes: (params?.documentTypes ?? []) as ("FACTURA" | "FACTURA_C" | "REMITO")[],
      paymentMethods: params?.paymentMethods ?? [],
      startDate: params?.from,
      endDate: params?.to,
      seller: params?.seller,
    },
  });
};

export const getSaleByIdAction = async (id: string): Promise<BillState | null> => {
  const session = await auth();
  if (!session?.user?.businessId) return null;

  try {
    const sale = await apiFetch<ApiSale>(`/sales/${encodeURIComponent(id)}`);
    return mapApiSaleToBillState(sale);
  } catch (error) {
    console.error("Error fetching sale:", error);
    return null;
  }
};

export const getUniqueSellersAction = async (): Promise<string[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    return await apiFetch<string[]>("/sales/sellers");
  } catch (error) {
    console.error("Error fetching unique sellers:", error);
    return [];
  }
};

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

export const getSaleHistoryAction = async (orderId: string) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return [];

  try {
    const history = await apiFetch<ApiSaleHistory[]>(
      `/sales/${encodeURIComponent(orderId)}/history`,
    );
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
    return [];
  }
};

export type OrderUpdateWithUser = {
  id: string;
  orderId: string;
  version: number;
  type: OrderUpdateType;
  message: string | null;
  date: Date;
  snapshot: unknown;
  changes: unknown;
  updatedBy: { name: string | null; email: string | null };
};
