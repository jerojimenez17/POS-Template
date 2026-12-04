"use server";

import { auth } from "@/auth";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { assertWritePermission } from "@/lib/auth-gates";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

type ApiBusiness = {
  name: string;
  slug: string;
  brand_logo: string | null;
  brand_primary_color: string | null;
  brand_secondary_color: string | null;
  default_invoice_due_days: number | null;
  enable_customer_notifications: boolean | null;
  enable_low_stock_alerts: boolean | null;
  low_stock_threshold: number | null;
  timezone: string | null;
};

export async function getBusinessConfig() {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  try {
    const business = await apiFetch<ApiBusiness>("/businesses/me");
    return {
      success: {
        name: business.name,
        slug: business.slug,
        brandLogo: business.brand_logo,
        brandPrimaryColor: business.brand_primary_color,
        brandSecondaryColor: business.brand_secondary_color,
        defaultInvoiceDueDays: business.default_invoice_due_days,
        enableCustomerNotifications: business.enable_customer_notifications,
        enableLowStockAlerts: business.enable_low_stock_alerts,
        lowStockThreshold: business.low_stock_threshold,
        timezone: business.timezone,
      },
    };
  } catch (error) {
    console.error("Error fetching business config:", error);
    return { error: apiErrorMessage(error, "Error al obtener configuración") };
  }
}

export async function updateBusinessConfig(data: {
  brandLogo?: string;
  brandPrimaryColor?: string;
  brandSecondaryColor?: string;
  defaultInvoiceDueDays?: number;
  enableCustomerNotifications?: boolean;
  enableLowStockAlerts?: boolean;
  lowStockThreshold?: number;
  timezone?: string;
}) {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };
  const permission = await assertWritePermission();
  if (!permission.success) {
    return { error: permission.error, code: permission.code };
  }

  try {
    await apiFetch("/businesses/me/settings", {
      method: "PATCH",
      json: {
        ...(data.brandLogo !== undefined ? { brand_logo: data.brandLogo } : {}),
        ...(data.brandPrimaryColor !== undefined
          ? { brand_primary_color: data.brandPrimaryColor }
          : {}),
        ...(data.brandSecondaryColor !== undefined
          ? { brand_secondary_color: data.brandSecondaryColor }
          : {}),
        ...(data.defaultInvoiceDueDays !== undefined
          ? { default_invoice_due_days: data.defaultInvoiceDueDays }
          : {}),
        ...(data.enableCustomerNotifications !== undefined
          ? { enable_customer_notifications: data.enableCustomerNotifications }
          : {}),
        ...(data.enableLowStockAlerts !== undefined
          ? { enable_low_stock_alerts: data.enableLowStockAlerts }
          : {}),
        ...(data.lowStockThreshold !== undefined
          ? { low_stock_threshold: data.lowStockThreshold }
          : {}),
        ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
      },
    });
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: "Configuración actualizada" };
  } catch (error) {
    console.error("Error updating business config:", error);
    return { error: apiErrorMessage(error, "Error al actualizar configuración") };
  }
}
