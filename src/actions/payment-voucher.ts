"use server";

import { z } from "zod";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

type VoucherStatus =
  | "NOT_REQUIRED"
  | "PENDING"
  | "ISSUING"
  | "AUTHORIZED"
  | "FAILED"
  | "UNKNOWN"
  | "MISSING";

export type PaymentVoucherStatusDTO = {
  status: VoucherStatus;
  proposedBillType?: "Factura A" | "Factura B" | "Factura C";
};

type ApiPaymentVoucher = {
  id: string;
  cash_movement_id: string;
  status: string;
  amount: string;
  bill_type: string;
  afip_voucher_type: number | null;
  invoice_number: number | null;
  invoice_point_of_sale: number | null;
  cae: string | null;
  cae_vencimiento: string | null;
  qr_data: string | null;
  issued_at: string | null;
  current_attempt: number;
  last_error_code: string | null;
  created_at: string;
  updated_at: string;
  fiscal_pending: boolean;
  fiscal_snapshot?: Record<string, unknown> | null;
  recipient?: Record<string, unknown> | null;
};

const paymentIdSchema = z
  .object({ cashMovementId: z.string().min(1).max(200) })
  .strict();
const issueSchema = z
  .object({
    cashMovementId: z.string().min(1).max(200),
    billType: z.enum(["Factura A", "Factura B", "Factura C"]),
    ptoVenta: z.number().int().positive(),
    retry: z.boolean().optional(),
  })
  .strict();

function mapVoucher(voucher: ApiPaymentVoucher): Record<string, unknown> {
  return {
    id: voucher.id,
    cashMovementId: voucher.cash_movement_id,
    status: voucher.status,
    amount: Number(voucher.amount),
    total: Number(voucher.amount),
    billType: voucher.bill_type,
    afipVoucherType: voucher.afip_voucher_type,
    invoiceNumber: voucher.invoice_number,
    invoicePointOfSale: voucher.invoice_point_of_sale,
    pointOfSale: voucher.invoice_point_of_sale,
    cae: voucher.cae,
    caeVencimiento: voucher.cae_vencimiento,
    qrData: voucher.qr_data,
    issuedAt: voucher.issued_at,
    fiscalSnapshot: voucher.fiscal_snapshot ?? null,
    recipient: voucher.recipient ?? null,
    currentAttempt: voucher.current_attempt,
    lastErrorCode: voucher.last_error_code,
    createdAt: voucher.created_at,
    updatedAt: voucher.updated_at,
    fiscalPending: voucher.fiscal_pending,
  };
}

export async function createOrRetryPaymentVoucherAction(
  input: unknown,
): Promise<Record<string, unknown>> {
  const parsed = issueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      paymentRecorded: true,
      voucherStatus: "FAILED",
      message: "Los datos del comprobante no son válidos",
    };
  }

  try {
    const voucher = await apiFetch<ApiPaymentVoucher>(
      `/fiscal/payments/${encodeURIComponent(
        parsed.data.cashMovementId,
      )}/${parsed.data.retry ? "retry" : "voucher"}`,
      {
        method: "POST",
        headers: {
          "Idempotency-Key": `payment-voucher-${parsed.data.cashMovementId}`,
        },
      },
    );
    return {
      paymentRecorded: true,
      voucherStatus: voucher.status,
      ...(voucher.status === "UNKNOWN"
        ? { reconciliationRequired: true }
        : {}),
    };
  } catch (error) {
    console.error("[payment-voucher] API issuance failed", {
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return {
      paymentRecorded: true,
      voucherStatus: "FAILED",
      message: apiErrorMessage(
        error,
        "No se pudo emitir el comprobante de pago",
      ),
    };
  }
}

export async function getPaymentVoucherStatusAction(
  input: unknown,
): Promise<PaymentVoucherStatusDTO | null> {
  const parsed = paymentIdSchema.safeParse(input);
  if (!parsed.success) return null;

  try {
    const voucher = await apiFetch<ApiPaymentVoucher>(
      `/fiscal/payments/${encodeURIComponent(
        parsed.data.cashMovementId,
      )}/voucher`,
    );
    return {
      status: voucher.status as VoucherStatus,
      ...(voucher.bill_type === "Factura A" ||
      voucher.bill_type === "Factura B" ||
      voucher.bill_type === "Factura C"
        ? {
            proposedBillType: voucher.bill_type as
              | "Factura A"
              | "Factura B"
              | "Factura C",
          }
        : {}),
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      (error as { status?: number }).status === 404
    ) {
      return { status: "MISSING" };
    }
    console.error("[payment-voucher] status read failed", {
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return null;
  }
}

export async function printPaymentVoucherAction(
  input: unknown,
): Promise<Record<string, unknown> | null> {
  const parsed = paymentIdSchema.safeParse(input);
  if (!parsed.success) return null;

  try {
    const voucher = await apiFetch<ApiPaymentVoucher>(
      `/fiscal/payments/${encodeURIComponent(
        parsed.data.cashMovementId,
      )}/voucher`,
    );
    if (voucher.status !== "AUTHORIZED") return null;
    return mapVoucher(voucher);
  } catch {
    return null;
  }
}

export async function reconcilePaymentVoucherAction(
  input: unknown,
): Promise<Record<string, unknown>> {
  const parsed = paymentIdSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "UNKNOWN", reconciliationRequired: true };
  }

  const voucher = await getPaymentVoucherStatusAction(parsed.data);
  if (!voucher) {
    return { status: "UNKNOWN", reconciliationRequired: true };
  }
  if (voucher.status === "AUTHORIZED") {
    return { status: "AUTHORIZED" };
  }
  if (voucher.status === "FAILED") {
    return { status: "FAILED", retryAllowed: true };
  }
  return { status: voucher.status, reconciliationRequired: true };
}
