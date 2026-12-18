"use server";

import { revalidateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { UserRole } from "@/lib/roles";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { CACHE_TAGS } from "@/lib/cache-tags";
import {
  createFeatureSchema,
  updateFeatureSchema,
  type CreateFeatureInput,
  type UpdateFeatureInput,
} from "@/schemas/plan-actions";
import type { FeatureCatalog, FeatureDefinition } from "@/types/plans";

export const getFeaturesAction = async (includeInactive = true) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return { error: "No autorizado" };

  try {
    const catalog = await apiFetch<FeatureCatalog>(
      `/admin/features?include_inactive=${includeInactive ? "true" : "false"}`,
    );
    return { success: true as const, data: catalog };
  } catch (error) {
    console.error("Features query failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudieron cargar las features") };
  }
};

export const createFeatureAction = async (input: CreateFeatureInput) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return { error: "No autorizado" };

  const parsed = createFeatureSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  try {
    const feature = await apiFetch<FeatureDefinition>("/admin/features", {
      method: "POST",
      json: parsed.data,
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Feature creada", data: feature };
  } catch (error) {
    console.error("Create feature failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudo crear la feature") };
  }
};

export const updateFeatureAction = async (featureId: string, input: UpdateFeatureInput) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return { error: "No autorizado" };

  const parsed = updateFeatureSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  try {
    const feature = await apiFetch<FeatureDefinition>(`/admin/features/${encodeURIComponent(featureId)}`, {
      method: "PATCH",
      json: parsed.data,
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Feature actualizada", data: feature };
  } catch (error) {
    console.error("Update feature failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudo actualizar la feature") };
  }
};

export const deactivateFeatureAction = async (featureId: string) => {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) return { error: "No autorizado" };

  try {
    await apiFetch(`/admin/features/${encodeURIComponent(featureId)}/deactivate`, {
      method: "POST",
    });
    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "Feature desactivada" };
  } catch (error) {
    console.error("Deactivate feature failed", { phase: "api", name: error instanceof Error ? error.name : "UnknownError" });
    return { error: apiErrorMessage(error, "No se pudo desactivar la feature") };
  }
};
