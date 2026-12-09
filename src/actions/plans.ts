"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { UserRole } from "@/lib/roles";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { CACHE_TAGS } from "@/lib/cache-tags";

const featureSchema = z.record(z.string(), z.boolean());

const limitSchema = z.record(z.string(), z.number().int().min(0));

export const planInputSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(50),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  features: featureSchema,
  limits: limitSchema,
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
  display_order: z.number().int().min(0).default(0),
});

export type PlanInput = z.infer<typeof planInputSchema>;

export interface FeatureDefinition {
  id: string;
  key: string;
  label: string;
  description: string;
  kind: "boolean" | "limit";
  group: string;
  default: unknown;
  is_active: boolean;
  display_order: number;
}

export interface FeatureCatalog {
  features: FeatureDefinition[];
  limits: FeatureDefinition[];
}

export interface PlanRecord {
  id: string;
  name: string;
  description: string | null;
  features: Record<string, unknown>;
  limits: Record<string, unknown>;
  is_active: boolean;
  is_default: boolean;
  is_custom: boolean;
  businesses_count: number;
  users_count: number;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export const getPlansAction = async () => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { success: false as const, error: "No autorizado" };
  }

  try {
    const plans = await apiFetch<PlanRecord[]>("/admin/plans");
    return { success: true as const, data: plans };
  } catch (error) {
    console.error("Plans query failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { success: false as const, error: apiErrorMessage(error, "No se pudieron cargar los planes") };
  }
};

export const createPlanAction = async (input: PlanInput) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { error: "No autorizado" };
  }

  const parsed = planInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos del plan inválidos" };
  }

  try {
    const plan = await apiFetch<PlanRecord>("/admin/plans", {
      method: "POST",
      json: parsed.data,
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Plan creado correctamente", data: plan };
  } catch (error) {
    console.error("Create plan failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudo crear el plan") };
  }
};

export const updatePlanAction = async (planId: string, input: PlanInput) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { error: "No autorizado" };
  }

  const parsed = planInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos del plan inválidos" };
  }

  try {
    const plan = await apiFetch<PlanRecord>(`/admin/plans/${encodeURIComponent(planId)}`, {
      method: "PATCH",
      json: parsed.data,
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Plan actualizado correctamente", data: plan };
  } catch (error) {
    console.error("Update plan failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudo actualizar el plan") };
  }
};

export const deactivatePlanAction = async (planId: string) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { error: "No autorizado" };
  }

  try {
    await apiFetch(`/admin/plans/${encodeURIComponent(planId)}`, {
      method: "PATCH",
      json: { is_active: false },
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Plan desactivado. No se borró ningún dato." };
  } catch (error) {
    console.error("Deactivate plan failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudo desactivar el plan") };
  }
};


export const getFeatureCatalogAction = async () => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { success: false as const, error: "No autorizado" };
  }

  try {
    const catalog = await apiFetch<FeatureCatalog>("/admin/features");
    return { success: true as const, data: catalog };
  } catch (error) {
    console.error("Feature catalog query failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { success: false as const, error: apiErrorMessage(error, "No se pudo cargar el catálogo de funcionalidades") };
  }
};
