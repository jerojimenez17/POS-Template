"use server";

import { UserRole } from "@prisma/client";
import { auth } from "../../auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import * as z from "zod";
import { ArcaFieldsSchema } from "@/schemas";
import { ArcaData } from "@/models/Arca";

type ApiFiscalConfig = {
  cuit: string | null;
  razon_social: string | null;
  inicio_actividades: string | null;
  condicion_iva: string;
  address: string | null;
  qz_tray: boolean;
  pto_venta: number[];
  cert_configured: boolean;
  key_configured: boolean;
};

function queryFor(businessId: string): string {
  return `?business_id=${encodeURIComponent(businessId)}`;
}

function canManage(
  session: { user: { role: UserRole; businessId: string | null } },
  businessId: string,
): string | null {
  if (session.user.role === UserRole.ADMIN && session.user.businessId !== businessId) {
    return "No autorizado para administrar otro negocio";
  }
  if (
    session.user.role !== UserRole.SUPER_ADMIN &&
    session.user.role !== UserRole.ADMIN
  ) {
    return "No autorizado";
  }
  return null;
}

export const updateBusinessArcaData = async (
  businessId: string,
  values: z.infer<typeof ArcaFieldsSchema>,
): Promise<{ success?: string; error?: string }> => {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autorizado" };
  if (
    session.user.role === UserRole.ADMIN &&
    session.user.businessId !== businessId
  ) {
    return { error: "No autorizado para modificar otro negocio" };
  }
  const denied = canManage(session, businessId);
  if (denied) return { error: denied };

  const validatedFields = ArcaFieldsSchema.safeParse(values);
  if (!validatedFields.success) return { error: "Campos inválidos" };

  const data = validatedFields.data;
  const cuit = data.cuit.replace(/\D/g, "");

  try {
    await apiFetch<ApiFiscalConfig>(`/fiscal/config${queryFor(businessId)}`, {
      method: "PUT",
      json: {
        cuit,
        razon_social: data.razonSocial,
        inicio_actividades: data.inicioActividades.toISOString(),
        condicion_iva: data.condicionIva,
      },
    });
    await apiFetch(`/fiscal/points-of-sale${queryFor(businessId)}`, {
      method: "PUT",
      json: { points: data.ptoVenta },
    });
    if (data.cert?.trim() && data.key?.trim()) {
      await apiFetch(`/fiscal/certificates${queryFor(businessId)}`, {
        method: "POST",
        json: { cert_pem: data.cert, key_pem: data.key },
      });
    }
    revalidateTag(CACHE_TAGS.ARCA, "max");
    return { success: "Datos de ARCA actualizados" };
  } catch (error) {
    console.error("ARCA Update Error:", error);
    return { error: apiErrorMessage(error, "Error al actualizar datos de ARCA") };
  }
};

export const getBusinessArcaData = async (
  businessId: string,
): Promise<{ success?: ArcaData; error?: string }> => {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autorizado" };
  const denied = canManage(session, businessId);
  if (denied) {
    return {
      error: session.user.role === UserRole.ADMIN
        ? "No autorizado para ver otro negocio"
        : denied,
    };
  }

  try {
    const config = await apiFetch<ApiFiscalConfig>(
      `/fiscal/config${queryFor(businessId)}`,
    );
    return {
      success: {
        cuit: config.cuit,
        razonSocial: config.razon_social,
        inicioActividades: config.inicio_actividades
          ? new Date(config.inicio_actividades)
          : null,
        condicionIva: config.condicion_iva as ArcaData["condicionIva"],
        cert: config.cert_configured ? "CONFIGURADO" : null,
        key: config.key_configured ? "CONFIGURADO" : null,
        ptoVenta: config.pto_venta,
      },
    };
  } catch (error) {
    console.error("Get ARCA Data Error:", error);
    return { error: apiErrorMessage(error, "Error al obtener datos de ARCA") };
  }
};
