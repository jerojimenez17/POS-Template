import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";
import { PlanManager } from "@/components/Superadmin/plan-manager";
import type { FeatureCatalog, PlanRecord } from "@/actions/plans";

export default async function PlansPage() {
  await requireSuperAdminPage();
  const [plans, catalog] = await Promise.all([
    apiFetch<PlanRecord[]>("/admin/plans"),
    apiFetch<FeatureCatalog>("/admin/features"),
  ]);

  return <PlanManager initialPlans={plans} catalog={catalog} />;
}
