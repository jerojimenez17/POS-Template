import { cache } from "react";
import { apiFetch } from "@/lib/api/client";
import type { ResolvedFeatures } from "@/types/plan";
import { PLAN_SEEDS } from "@/types/plan";

type JsonRecord = Record<string, unknown>;

type ApiEntitlements = {
  plan: string;
  features: JsonRecord;
  limits: JsonRecord;
  source: string;
};

/**
 * Hardcoded BASIC defaults used only when the API cannot be reached.
 */
const BASIC_DEFAULTS: JsonRecord = {};
for (const seed of PLAN_SEEDS) {
  if (seed.name === "BASIC") {
    Object.assign(BASIC_DEFAULTS, seed.features, seed.limits);
    break;
  }
}
BASIC_DEFAULTS.plan = "BASIC";

/**
 * Pure merge function: overrides values take precedence over plan defaults.
 */
export function resolveFeatures(
  planDef: { features: JsonRecord; limits: JsonRecord },
  overrides: JsonRecord | null,
  planName?: string,
): ResolvedFeatures {
  const merged: JsonRecord = {};
  for (const source of [planDef.features, planDef.limits]) {
    for (const [key, value] of Object.entries(source)) {
      merged[key] = value;
    }
  }

  if (overrides) {
    for (const [key, value] of Object.entries(overrides)) {
      if (key in merged) {
        merged[key] = value;
      }
    }
  }

  merged.plan = planName ?? "UNKNOWN";
  return merged as unknown as ResolvedFeatures;
}

/**
 * Loads the effective plan from the API.
 *
 * The API owns PlanDefinition, overrides and the DEMO -> BASIC downgrade.
 * The frontend only flattens features + limits for UI checks.
 */
export async function getEffectivePlan(
  businessId: string,
): Promise<ResolvedFeatures> {
  void businessId;
  try {
    const entitlements = await apiFetch<ApiEntitlements>(
      "/businesses/me/entitlements",
    );
    return resolveFeatures(
      { features: entitlements.features, limits: entitlements.limits },
      null,
      entitlements.plan,
    );
  } catch (error) {
    console.error("Unable to load entitlements from the API:", error);
    return { ...BASIC_DEFAULTS } as unknown as ResolvedFeatures;
  }
}

/**
 * Cached version of getEffectivePlan for use within the same request.
 */
export const getCachedPlan = cache(getEffectivePlan);

/**
 * Checks if a business has capacity for a given resource.
 */
export async function checkLimit(
  businessId: string,
  resource: "products" | "users" | "clients" | "cashboxes",
  currentCount: number,
): Promise<void> {
  const plan = await getCachedPlan(businessId);
  const key =
    `max${resource.charAt(0).toUpperCase() + resource.slice(1)}` as keyof typeof plan;
  const limit = plan[key] as number;

  if (limit !== null && limit !== undefined && currentCount >= limit) {
    throw new Error(
      `Límite del plan alcanzado: máximo ${limit} ${resource}. Mejorá tu plan para ampliarlo.`,
    );
  }
}

/**
 * Resolves a flat feature object from an API entitlements payload.
 */
export function resolvePlanFromEntitlements(
  entitlements: ApiEntitlements,
): ResolvedFeatures {
  return resolveFeatures(
    { features: entitlements.features, limits: entitlements.limits },
    null,
    entitlements.plan,
  );
}

/**
 * Resolves plan features from an already-loaded business object.
 * Kept for callers that receive plan data as a nested object.
 */
export function resolvePlanFromBusiness(business: {
  planDefinition: {
    name?: string;
    features: unknown;
    limits: unknown;
  } | null;
}): ResolvedFeatures | null {
  if (!business.planDefinition) return null;
  return resolveFeatures(
    {
      features: business.planDefinition.features as JsonRecord,
      limits: business.planDefinition.limits as JsonRecord,
    },
    null,
    business.planDefinition.name ?? "UNKNOWN",
  );
}
