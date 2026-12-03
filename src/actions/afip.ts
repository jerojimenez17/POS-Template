"use server";

import { auth } from "@/auth";
import { UserRole } from "@/lib/roles";
import { ApiRequestError, apiErrorMessage, apiFetch } from "@/lib/api/client";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import type { AuthorizedFiscalSnapshotV1 } from "@/services/afip/credit-note";

export type AfipVoucherOperationResult =
  | {
      success: true;
      data: {
        cae: string;
        vencimiento: string;
        nroComprobante: number | string;
        qrData: string;
        ptoVenta?: number | string;
        fiscalSnapshot?: AuthorizedFiscalSnapshotV1;
        fiscalSnapshotToken?: string;
        sourcePath: "direct" | "afip" | "data" | "data.afip";
      };
    }
  | {
      error: string;
      diagnostic?: unknown;
      issuanceNotStarted?: true;
    };

export type CreateAfipVoucherResult = AfipVoucherOperationResult;

type ApiInvoice = {
  order_id: string;
  status?: string;
  bill_type: string;
  afip_voucher_type: number;
  cae: string;
  cae_vencimiento: string | null;
  voucher_number: number;
  point_of_sale: number;
  issued_at: string;
  qr_data: string | null;
  fiscal_snapshot: Record<string, unknown>;
};

const CREDIT_NOTE_FIELDS = [
  "nroAsociado",
  "ptoVentaAsociado",
  "caeAsociado",
  "CbtesAsoc",
] as const;

function preIssueError(message: string): CreateAfipVoucherResult {
  return { error: message, issuanceNotStarted: true };
}

export const createAfipVoucherAction = async (
  billState: unknown,
): Promise<CreateAfipVoucherResult> => {
  let sessionUser:
    | { id?: string | null; businessId?: string | null; role?: string | null }
    | undefined;
  try {
    const session = await auth();
    sessionUser = session?.user;
  } catch {
    return preIssueError(
      "No se pudo validar la sesión antes de iniciar la emisión",
    );
  }

  if (
    !sessionUser?.id ||
    !sessionUser.businessId ||
    !sessionUser.role ||
    (sessionUser.role !== UserRole.USER &&
      sessionUser.role !== UserRole.ADMIN &&
      sessionUser.role !== UserRole.SUPER_ADMIN)
  ) {
    return preIssueError("No autorizado");
  }

  if (typeof billState !== "object" || billState === null) {
    return preIssueError("Los datos de la factura no son válidos");
  }
  const candidate = billState as Record<string, unknown>;
  if (CREDIT_NOTE_FIELDS.some((field) => field in candidate)) {
    return preIssueError(
      "Las Notas de Crédito se emiten desde el flujo fiscal autorizado",
    );
  }

  const orderId = typeof candidate.id === "string" ? candidate.id.trim() : "";
  if (!orderId) {
    return preIssueError(
      "La venta debe guardarse antes de emitir el comprobante fiscal",
    );
  }
  const billType = candidate.billType;
  if (
    billType !== "Factura A" &&
    billType !== "Factura B" &&
    billType !== "Factura C"
  ) {
    return preIssueError("Seleccione Factura A, Factura B o Factura C");
  }
  const rawPointOfSale = candidate.ptoVenta;
  const pointOfSale =
    rawPointOfSale === undefined || rawPointOfSale === null
      ? undefined
      : Number(rawPointOfSale);
  if (
    pointOfSale !== undefined &&
    (!Number.isSafeInteger(pointOfSale) || pointOfSale <= 0)
  ) {
    return preIssueError("El punto de venta no es válido");
  }

  try {
    const invoice = await apiFetch<ApiInvoice>("/fiscal/invoices", {
      method: "POST",
      headers: { "Idempotency-Key": `invoice-${orderId}` },
      json: {
        order_id: orderId,
        bill_type: billType,
        point_of_sale: pointOfSale,
      },
    });
    revalidateTag(CACHE_TAGS.SALES, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.ARCA, "max");
    if (invoice.status === "PENDING") {
      return preIssueError(
        "La factura qued? pendiente de confirmaci?n en AFIP. Reintent? consultar el estado antes de emitir otra.",
      );
    }
    const fiscalSnapshot = invoice.fiscal_snapshot
      ? (invoice.fiscal_snapshot as unknown as AuthorizedFiscalSnapshotV1)
      : undefined;

    return {
      success: true,
      data: {
        cae: invoice.cae,
        vencimiento: invoice.cae_vencimiento || "",
        nroComprobante: invoice.voucher_number,
        qrData: invoice.qr_data || "",
        ptoVenta: invoice.point_of_sale,
        sourcePath: "data",
        ...(fiscalSnapshot ? { fiscalSnapshot } : {}),
      },
    };
  } catch (error) {
    console.error("[createAfipVoucher] API issuance failed", {
      errorType: error instanceof Error ? error.name : typeof error,
    });
    if (error instanceof ApiRequestError) {
      return preIssueError(apiErrorMessage(error, "No se pudo emitir la factura"));
    }
    return preIssueError("No se pudo iniciar la emisión de la factura");
  }
};
