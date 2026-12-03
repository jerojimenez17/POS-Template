"use server";

import { auth } from "@/auth";
import { UserRole } from "@/lib/roles";
import { ApiRequestError, apiErrorMessage, apiFetch } from "@/lib/api/client";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { z } from "zod";

const inputSchema = z
  .object({
    orderId: z.string().min(1),
    idempotencyKey: z.string().min(1).max(200),
    confirmed: z.literal(true),
    missingFiscalData: z
      .object({
        billType: z.enum(["Factura A", "Factura B", "Factura C"]).optional(),
        invoicePointOfSale: z.number().int().positive().optional(),
        invoiceNumber: z.number().int().positive().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export type CreateCreditNoteResult =
  | {
      success: true;
      data: {
        creditNoteCAE: string;
        creditNoteNumber: number;
        creditNotePointOfSale: number;
      };
    }
  | {
      success: false;
      error: string;
      pending?: boolean;
      canFinalizeLocally?: boolean;
      code?:
        | "UNAUTHORIZED"
        | "NOT_ELIGIBLE"
        | "PENDING"
        | "AFIP_ERROR"
        | "CONFLICT"
        | "INTERNAL_ERROR";
    };

type ApiCreditNote = {
  order_id: string;
  sale_return_id: string;
  bill_type: string;
  afip_voucher_type: number;
  cae: string;
  voucher_number: number;
  point_of_sale: number;
  total: string;
  issued_at: string;
  qr_data: string | null;
  fiscal_snapshot: Record<string, unknown>;
};

function mapError(error: unknown): CreateCreditNoteResult {
  if (error instanceof ApiRequestError) {
    const code =
      error.status === 401 || error.status === 403
        ? "UNAUTHORIZED"
        : error.status === 409
          ? "CONFLICT"
          : error.status === 422
            ? "NOT_ELIGIBLE"
            : "AFIP_ERROR";
    return {
      success: false,
      error: apiErrorMessage(error, "No se pudo autorizar la Nota de Crédito"),
      code,
    };
  }
  return {
    success: false,
    error: "No se pudo autorizar la Nota de Crédito",
    code: "INTERNAL_ERROR",
  };
}

export async function createCreditNoteAction(
  input: unknown,
): Promise<CreateCreditNoteResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Datos de Nota de Crédito inválidos",
      code: "NOT_ELIGIBLE",
    };
  }

  const session = await auth();
  const role = session?.user?.role;
  if (
    !role ||
    (role !== UserRole.USER &&
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPER_ADMIN)
  ) {
    return {
      success: false,
      error: "No hay una sesión autorizada para emitir Notas de Crédito",
      code: "UNAUTHORIZED",
    };
  }
  if (!session.user.businessId) {
    return {
      success: false,
      error: "No hay una sesión autorizada",
      code: "UNAUTHORIZED",
    };
  }

  try {
    const note = await apiFetch<ApiCreditNote>("/fiscal/credit-notes", {
      method: "POST",
      headers: { "Idempotency-Key": parsed.data.idempotencyKey },
      json: {
        order_id: parsed.data.orderId,
        reason: "Nota de crédito",
        ...(parsed.data.missingFiscalData?.invoicePointOfSale !== undefined
          ? { point_of_sale: parsed.data.missingFiscalData.invoicePointOfSale }
          : {}),
      },
    });
    revalidateTag(CACHE_TAGS.SALES, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.CLIENTS, "max");
    revalidateTag(CACHE_TAGS.ARCA, "max");
    return {
      success: true,
      data: {
        creditNoteCAE: note.cae,
        creditNoteNumber: note.voucher_number,
        creditNotePointOfSale: note.point_of_sale,
      },
    };
  } catch (error) {
    console.error("Credit note issuance failed:", error);
    return mapError(error);
  }
}
