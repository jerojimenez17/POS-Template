"use server";

import { auth } from "../../auth";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

type ApiBusiness = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  account_status: string;
  last_payment_date: string | null;
  cuit: string | null;
  razon_social: string | null;
  inicio_actividades: string | null;
  condicion_iva: string;
  address: string | null;
};

export const getBusinessBySlug = async (slug: string) => {
  try {
    const business = await apiFetch<ApiBusiness>(
      `/public/businesses/${encodeURIComponent(slug)}/lookup`,
    );
    return {
      id: business.id,
      name: business.name,
      slug: business.slug,
      logo: business.logo,
    };
  } catch (error) {
    console.error("Error fetching business by slug:", error);
    return null;
  }
};

export const getBusinessStatusAction = async () => {
  const session = await auth();
  if (!session?.user?.businessId) return null;

  try {
    const business = await apiFetch<ApiBusiness>("/businesses/me");
    const now = new Date();
    const dayOfMonth = now.getDate();
    const lastPaymentDate = business.last_payment_date
      ? new Date(business.last_payment_date)
      : null;
    const isPaidThisMonth =
      lastPaymentDate !== null &&
      lastPaymentDate.getMonth() === now.getMonth() &&
      lastPaymentDate.getFullYear() === now.getFullYear();

    let message: string | null = null;
    let shouldBlock = false;
    let type: "info" | "warning" | "error" = "info";

    if (business.account_status === "DESACTIVADO") {
      message =
        "Tu cuenta ha sido desactivada por falta de pago. Contacta al soporte.";
      shouldBlock = true;
      type = "error";
    } else if (dayOfMonth > 10 && !isPaidThisMonth) {
      if (business.account_status === "ACTIVO") {
        message =
          "Tu pago está vencido. Regulariza tu situación para evitar la desactivación.";
        type = "warning";
      }
    } else if (dayOfMonth >= 1 && dayOfMonth <= 10 && !isPaidThisMonth) {
      message = `Recuerda realizar el pago mensual antes del día 10. (Restan ${
        10 - dayOfMonth
      } días)`;
      type = "info";
    }

    return {
      status: business.account_status,
      message,
      shouldBlock,
      type,
    };
  } catch (error) {
    console.error("Error checking business status:", error);
    return null;
  }
};

export const updateBusinessStatusAction = async (
  businessId: string,
  status: "ACTIVO" | "MOROSO" | "DESACTIVADO",
) => {
  const session = await auth();
  if (session?.user?.role !== "SUPER_ADMIN") return { error: "No autorizado" };

  try {
    await apiFetch(`/admin/businesses/${encodeURIComponent(businessId)}/status`, {
      method: "PATCH",
      json: { status },
    });
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: true };
  } catch (error) {
    console.error("Error updating business status:", error);
    return { error: apiErrorMessage(error, "Error al actualizar estado") };
  }
};

export const registerPaymentAction = async (
  businessId: string,
  amount?: number,
) => {
  const session = await auth();
  if (session?.user?.role !== "SUPER_ADMIN") return { error: "No autorizado" };
  if (!amount || amount <= 0) {
    return { error: "El importe del pago es obligatorio" };
  }

  try {
    await apiFetch(`/admin/businesses/${encodeURIComponent(businessId)}/payments`, {
      method: "POST",
      json: { amount },
    });
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: true };
  } catch (error) {
    console.error("Error registering payment:", error);
    return { error: apiErrorMessage(error, "Error al registrar pago") };
  }
};

export const getBusinessBillingInfoAction = async () => {
  const session = await auth();
  if (!session?.user?.businessId) return null;

  try {
    const business = await apiFetch<ApiBusiness>("/businesses/me");
    return {
      cuit: business.cuit,
      razonSocial: business.razon_social,
      inicioActividades: business.inicio_actividades
        ? new Date(business.inicio_actividades)
        : null,
      condicionIva: business.condicion_iva,
      address: business.address,
    };
  } catch (error) {
    console.error("Error fetching business billing info:", error);
    return null;
  }
};
