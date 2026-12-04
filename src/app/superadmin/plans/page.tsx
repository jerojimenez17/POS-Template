import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";
import { PlanManager } from "@/components/Superadmin/plan-manager";
import type { PlanRecord } from "@/actions/plans";

export default async function PlansPage() {
  await requireSuperAdminPage();
  const plans = await apiFetch<PlanRecord[]>("/admin/plans");

  return <PlanManager initialPlans={plans} />;
}
