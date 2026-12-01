"use server";

import { auth } from "../../auth";
import { UserRole } from "@prisma/client";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import type { AfipPointSaleError } from "@/services/afip/point-sale-validation";

export interface VoucherNumberResult {
  success?: number;
  error?: string;
  errorDetails?: AfipPointSaleError;
}

export const getVoucherNumberAction = async (
  puntoVenta: number,
  tipoFactura: number,
): Promise<VoucherNumberResult> => {
  const session = await auth();
  const role = session?.user?.role;
  if (
    !role ||
    (role !== UserRole.USER &&
      role !== UserRole.SUPER_ADMIN &&
      role !== UserRole.ADMIN)
  ) {
    return { error: "No autorizado" };
  }
  if (!session?.user?.businessId) {
    return { error: "Usuario sin negocio asignado" };
  }

  try {
    const result = await apiFetch<{ number: number }>(
      `/fiscal/vouchers/next-number?point_of_sale=${encodeURIComponent(
        String(puntoVenta),
      )}&voucher_type=${encodeURIComponent(String(tipoFactura))}`,
    );
    return { success: result.number };
  } catch (error) {
    console.error("Error fetching next voucher number:", error);
    return {
      error: apiErrorMessage(
        error,
        "Error al obtener la numeración del comprobante",
      ),
    };
  }
};
