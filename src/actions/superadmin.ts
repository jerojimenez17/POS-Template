"use server";

import { UserRole } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { auth } from "@/lib/auth";
import { fail } from "@/lib/action-result";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

type ApiPlan = {
  id: string;
  name: string;
};

type ApiBusinessAdmin = {
  id: string;
  name: string;
  slug: string;
  timezone: string | null;
  account_status: string;
  plan_name: string | null;
  last_payment_date: string | null;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
};

export const promoteToAdmin = async (userId: string, businessName: string, slug: string) => {
  try {
    await apiFetch("/admin/businesses", {
      method: "POST",
      json: { name: businessName, slug, owner_user_id: userId },
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "User promoted and business created." };
  } catch (error) {
    console.error("Promote Error:", error);
    return fail(apiErrorMessage(error, "Failed to promote user."));
  }
};

export const getAllBusinesses = async () => {
    const session = await auth();

    if (session?.user.role !== UserRole.SUPER_ADMIN) {
        return { error: "No autorizado" };
    }

    try {
        const businesses = await apiFetch<ApiBusinessAdmin[]>("/admin/businesses");
        return { success: businesses };
    } catch (error) {
        console.error("Error fetching businesses:", error);
        return fail("Error al obtener negocios");
    }
};

export const deleteBusiness = async (businessId: string) => {
    const session = await auth();

    if (session?.user.role !== UserRole.SUPER_ADMIN) {
        return { error: "No autorizado" };
    }

    try {
        await apiFetch(`/admin/businesses/${encodeURIComponent(businessId)}`, {
            method: "DELETE",
        });
        revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
        return { success: "Negocio eliminado" };
    } catch (error) {
        console.error("Error deleting business:", error);
        return fail(apiErrorMessage(error, "Error al eliminar negocio"));
    }
};

export const updateBusinessPlanAction = async (payload: {
  businessId: string;
  planDefinitionId: string;
}) => {
  const session = await auth();

  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { success: false, error: "No autorizado" };
  }

  try {
    const plans = await apiFetch<ApiPlan[]>("/admin/plans");
    const plan = plans.find((item) => item.id === payload.planDefinitionId);
    if (!plan) {
      return { success: false, error: "Plan no encontrado" };
    }

    // Preserve the trial window when the plan assignment does not change it.
    const business = await apiFetch<ApiBusinessAdmin>(
      `/admin/businesses/${encodeURIComponent(payload.businessId)}`,
    );
    await apiFetch(
      `/admin/businesses/${encodeURIComponent(payload.businessId)}/entitlements`,
      {
        method: "PUT",
        json: {
          plan_name: plan.name,
          trial_ends_at: business.trial_ends_at,
        },
      },
    );

    try {
      revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    } catch {
      // Ignore static generation store missing in test environments
    }
    return { success: true };
  } catch (error) {
    console.error("Error updating business plan:", error);
    return fail(apiErrorMessage(error, "Error al actualizar el plan del negocio"));
  }
};
