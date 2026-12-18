import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";
import { BusinessManager } from "@/components/Superadmin/business-manager";
import type { FeatureCatalog, PlanRecord } from "@/types/plans";

type ApiBusiness = {
  id: string;
  name: string;
  slug: string;
  timezone: string | null;
  account_status: string;
  plan_name: string | null;
  owner_name: string | null;
  owner_email: string | null;
  users_count: number;
  billed_total: string;
  arca_configured: boolean;
  created_at: string;
  updated_at: string;
  feature_overrides?: Record<string, unknown>;
  limit_overrides?: Record<string, unknown>;
};

export default async function BusinessesPage({
  searchParams,
}: {
  searchParams?: Promise<{ open?: string }>;
}) {
  await requireSuperAdminPage();
  const { open } = (await searchParams) ?? {};
  const [businesses, plans, catalog] = await Promise.all([
    apiFetch<ApiBusiness[]>("/admin/businesses"),
    apiFetch<PlanRecord[]>("/admin/plans"),
    apiFetch<FeatureCatalog>("/admin/features"),
  ]);

  return (
    <BusinessManager
      initialBusinesses={businesses}
      plans={plans}
      catalog={catalog}
      initialOpenBusinessId={open ?? null}
    />
  );
}
