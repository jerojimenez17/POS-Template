import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";
import { FeatureManager } from "@/components/Superadmin/feature-manager";
import type { FeatureCatalog, FeatureDefinition } from "@/actions/plans";

export default async function FeaturesPage() {
  await requireSuperAdminPage();
  const catalog = await apiFetch<FeatureCatalog>("/admin/features?include_inactive=true");
  const features: FeatureDefinition[] = [...catalog.features, ...catalog.limits];

  return <FeatureManager initialFeatures={features} />;
}
