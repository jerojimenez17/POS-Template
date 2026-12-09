import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { FiscalHealthManager } from "@/components/Superadmin/fiscal-health-manager";
import type { FiscalHealthPage } from "@/actions/fiscal-health";

const EMPTY_PAGE: FiscalHealthPage = {
  items: [],
  total: 0,
  page: 1,
  page_size: 25,
};

export default async function FiscalHealthPage() {
  await requireSuperAdminPage();
  let initialData = EMPTY_PAGE;
  let initialError: string | null = null;
  try {
    initialData = await apiFetch<FiscalHealthPage>(
      "/admin/fiscal/health?page=1&page_size=25",
    );
  } catch (error) {
    console.error("Fiscal health page failed", {
      phase: "api",
      name: error instanceof Error ? error.name : "UnknownError",
    });
    initialError = apiErrorMessage(error, "No se pudo cargar la salud fiscal");
  }

  return <FiscalHealthManager initialData={initialData} initialError={initialError} />;
}
