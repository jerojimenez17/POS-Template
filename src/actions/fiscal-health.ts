"use server";

import { z } from "zod";
import { revalidateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { UserRole } from "@/lib/roles";

export type FiscalHealthState = "OK" | "ATENCION" | "CRITICO" | "SIN_DATOS";

export interface FiscalIssuanceAdmin {
  id: string;
  business_id: string;
  kind: string;
  resource_id: string;
  status: string;
  voucher_type: number | null;
  point_of_sale: number | null;
  number: number | null;
  cae: string | null;
  cae_vencimiento: string | null;
  total: string | null;
  error_code: string | null;
  created_at: string;
  updated_at: string;
  identity_complete: boolean;
  reconcile_available: boolean;
}

export interface BusinessFiscalHealth {
  business_id: string;
  business_name: string;
  slug: string;
  account_status: string;
  state: FiscalHealthState;
  reason_code: string;
  reason: string;
  arca_configured: boolean;
  pending_count: number;
  last_issuance: FiscalIssuanceAdmin | null;
  last_error: FiscalIssuanceAdmin | null;
  last_success_at: string | null;
  checked_at: string;
}

export interface FiscalHealthPage {
  items: BusinessFiscalHealth[];
  total: number;
  page: number;
  page_size: number;
}

export interface FiscalIssuancePage {
  items: FiscalIssuanceAdmin[];
  total: number;
  page: number;
  page_size: number;
}

export interface FiscalReconciliationResult {
  id: string;
  status: string;
  cae: string | null;
  error_code: string | null;
  updated_at: string;
}

const healthFiltersSchema = z.object({
  search: z.string().trim().max(100).optional(),
  state: z.enum(["OK", "ATENCION", "CRITICO", "SIN_DATOS"]).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(25),
});

const issuanceFiltersSchema = z.object({
  status: z.string().trim().max(30).optional(),
  kind: z.string().trim().max(30).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(25),
});

const identifierSchema = z.string().trim().min(1).max(100);

async function requireSuperAdmin(): Promise<ActionResult<never> | null> {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return fail("No autorizado", "FORBIDDEN");
  }
  return null;
}

export async function getFiscalHealthAction(
  filters: z.input<typeof healthFiltersSchema> = {},
): Promise<ActionResult<FiscalHealthPage>> {
  const denied = await requireSuperAdmin();
  if (denied) return denied;
  const parsed = healthFiltersSchema.safeParse(filters);
  if (!parsed.success) return fail("Filtros inválidos", "VALIDATION_ERROR");
  const query = new URLSearchParams({
    page: String(parsed.data.page),
    page_size: String(parsed.data.pageSize),
  });
  if (parsed.data.search) query.set("search", parsed.data.search);
  if (parsed.data.state) query.set("state", parsed.data.state);
  try {
    const data = await apiFetch<FiscalHealthPage>(
      `/admin/fiscal/health?${query.toString()}`,
    );
    return ok(data);
  } catch (error) {
    console.error("Fiscal health query failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return fail(apiErrorMessage(error, "No se pudo cargar la salud fiscal"));
  }
}

export async function getBusinessFiscalHealthAction(
  businessId: string,
): Promise<ActionResult<BusinessFiscalHealth>> {
  const denied = await requireSuperAdmin();
  if (denied) return denied;
  const parsed = identifierSchema.safeParse(businessId);
  if (!parsed.success) return fail("Negocio inválido", "VALIDATION_ERROR");
  try {
    const data = await apiFetch<BusinessFiscalHealth>(
      `/admin/businesses/${encodeURIComponent(parsed.data)}/fiscal-health`,
    );
    return ok(data);
  } catch (error) {
    console.error("Business fiscal health query failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return fail(apiErrorMessage(error, "No se pudo cargar el detalle fiscal"));
  }
}

export async function getBusinessFiscalIssuancesAction(
  businessId: string,
  filters: z.input<typeof issuanceFiltersSchema> = {},
): Promise<ActionResult<FiscalIssuancePage>> {
  const denied = await requireSuperAdmin();
  if (denied) return denied;
  const business = identifierSchema.safeParse(businessId);
  const parsed = issuanceFiltersSchema.safeParse(filters);
  if (!business.success || !parsed.success) {
    return fail("Filtros inválidos", "VALIDATION_ERROR");
  }
  const query = new URLSearchParams({
    page: String(parsed.data.page),
    page_size: String(parsed.data.pageSize),
  });
  if (parsed.data.status) query.set("status", parsed.data.status);
  if (parsed.data.kind) query.set("kind", parsed.data.kind);
  try {
    const data = await apiFetch<FiscalIssuancePage>(
      `/admin/businesses/${encodeURIComponent(business.data)}/fiscal-issuances?${query.toString()}`,
    );
    return ok(data);
  } catch (error) {
    console.error("Fiscal issuances query failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return fail(apiErrorMessage(error, "No se pudieron cargar las emisiones"));
  }
}

export async function reconcileFiscalIssuanceAction(
  businessId: string,
  issuanceId: string,
): Promise<ActionResult<FiscalReconciliationResult>> {
  const denied = await requireSuperAdmin();
  if (denied) return denied;
  const business = identifierSchema.safeParse(businessId);
  const issuance = identifierSchema.safeParse(issuanceId);
  if (!business.success || !issuance.success) {
    return fail("Emisión inválida", "VALIDATION_ERROR");
  }
  try {
    const data = await apiFetch<FiscalReconciliationResult>(
      `/fiscal/issuances/${encodeURIComponent(issuance.data)}/reconcile?business_id=${encodeURIComponent(business.data)}`,
      { method: "POST" },
    );
    try {
      revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
      revalidateTag(CACHE_TAGS.BUSINESS, "max");
    } catch {
      // Static generation store is unavailable in tests.
    }
    return ok(data);
  } catch (error) {
    console.error("Fiscal reconciliation failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return fail(
      apiErrorMessage(error, "No se pudo reconciliar la emisión fiscal"),
    );
  }
}
