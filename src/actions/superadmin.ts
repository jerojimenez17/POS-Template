"use server";

import { UserRole } from "@/lib/roles";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { auth } from "@/lib/auth";
import { fail } from "@/lib/action-result";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { z } from "zod";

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
  users_count?: number;
  billed_total?: string;
  arca_configured?: boolean;
  feature_overrides?: Record<string, unknown>;
  limit_overrides?: Record<string, unknown>;
};

export const promoteToAdmin = async (userId: string, businessName: string, slug: string) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { error: "No autorizado" };
  }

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
  featureOverrides?: Record<string, boolean>;
  limitOverrides?: Record<string, number>;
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
          ...(payload.featureOverrides !== undefined
            ? { feature_overrides: payload.featureOverrides }
            : {}),
          ...(payload.limitOverrides !== undefined
            ? { limit_overrides: payload.limitOverrides }
            : {}),
        },
      },
    );

    try {
      revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
      revalidateTag(CACHE_TAGS.BUSINESS, "max");
    } catch {
      // Ignore static generation store missing in test environments
    }
    return { success: true };
  } catch (error) {
    console.error("Error updating business plan:", error);
    return fail(apiErrorMessage(error, "Error al actualizar el plan del negocio"));
  }
};


const newBusinessSchema = z.object({
  name: z.string().trim().min(1, "El nombre del negocio es obligatorio").max(200),
  slug: z.string().trim().min(1, "El slug es obligatorio").max(100),
  timezone: z.string().trim().max(100).optional(),
  admin_name: z.string().trim().min(1, "El nombre del administrador es obligatorio").max(100),
  admin_email: z.string().trim().email("El email del administrador no es válido"),
  admin_password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(200),
});

const editBusinessSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(200),
  slug: z.string().trim().min(1, "El slug es obligatorio").max(100),
  timezone: z.string().trim().max(100).optional(),
});

const customPlanSchema = z.object({
  features: z.record(z.string(), z.boolean()),
  limits: z.record(z.string(), z.number().int().min(0)),
});

export const createBusinessAction = async (input: z.infer<typeof newBusinessSchema>) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return fail("No autorizado");

  const parsed = newBusinessSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Datos inválidos");

  try {
    await apiFetch("/admin/businesses", {
      method: "POST",
      json: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        timezone: parsed.data.timezone || undefined,
        admin_name: parsed.data.admin_name,
        admin_email: parsed.data.admin_email,
        admin_password: parsed.data.admin_password,
      },
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Negocio y administrador creados" };
  } catch (error) {
    console.error("Create business failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return fail(apiErrorMessage(error, "No se pudo crear el negocio"));
  }
};

export const updateBusinessAction = async (
  businessId: string,
  input: z.infer<typeof editBusinessSchema>,
) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return fail("No autorizado");

  const parsed = editBusinessSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Datos inválidos");

  try {
    await apiFetch(`/admin/businesses/${encodeURIComponent(businessId)}`, {
      method: "PATCH",
      json: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        timezone: parsed.data.timezone || undefined,
      },
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Negocio actualizado" };
  } catch (error) {
    console.error("Update business failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return fail(apiErrorMessage(error, "No se pudo actualizar el negocio"));
  }
};

export const saveCustomPlanAction = async (
  businessId: string,
  input: z.infer<typeof customPlanSchema>,
) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return fail("No autorizado");

  const parsed = customPlanSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Datos del plan inválidos");

  try {
    await apiFetch(`/admin/businesses/${encodeURIComponent(businessId)}/custom-plan`, {
      method: "PUT",
      json: parsed.data,
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: "Plan personalizado guardado para el negocio" };
  } catch (error) {
    console.error("Custom plan failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return fail(apiErrorMessage(error, "No se pudo guardar el plan personalizado"));
  }
};


export interface BusinessAdminUser {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  status: string;
  business_id: string | null;
  business_name: string | null;
}

export const getBusinessAdminsAction = async (businessId: string) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return fail("No autorizado");

  try {
    const users = await apiFetch<BusinessAdminUser[]>(
      `/admin/businesses/${encodeURIComponent(businessId)}/admins`,
    );
    return { success: true as const, data: users };
  } catch (error) {
    console.error("Business admins query failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return fail(apiErrorMessage(error, "No se pudieron cargar los administradores"));
  }
};

const businessAdminSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(100),
  email: z.string().trim().email("El email no es válido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(200),
});

export const createBusinessAdminAction = async (
  businessId: string,
  input: z.infer<typeof businessAdminSchema>,
) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return fail("No autorizado");

  const parsed = businessAdminSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Datos inválidos");

  try {
    const user = await apiFetch<BusinessAdminUser>(
      `/admin/businesses/${encodeURIComponent(businessId)}/admins`,
      { method: "POST", json: parsed.data },
    );
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Administrador creado", data: user };
  } catch (error) {
    console.error("Create business admin failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return fail(apiErrorMessage(error, "No se pudo crear el administrador"));
  }
};

export const deactivateBusinessAdminAction = async (businessId: string, userId: string) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return fail("No autorizado");

  try {
    const result = await apiFetch<{ admin_id: string; business_deactivated: boolean }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/admins/${encodeURIComponent(userId)}/deactivate`,
      { method: "POST" },
    );
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Administrador dado de baja", businessDeactivated: result.business_deactivated };
  } catch (error) {
    console.error("Deactivate business admin failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return fail(apiErrorMessage(error, "No se pudo dar de baja el administrador"));
  }
};
