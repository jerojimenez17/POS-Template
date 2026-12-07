import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getCashboxes } from "@/actions/cashbox";
import { CashboxesManager } from "@/components/admin/cashboxes-manager";
import { resolveBranchScope } from "@/lib/server/branch-context";

export const metadata = {
  title: "Administrar Cajas",
};

export default async function AdminCashboxesPage() {
  const session = await auth();

  if (!session || !session.user || session.user.role !== "ADMIN" || !session.user.businessId || !session.user.id) {
    redirect("/");
  }

  const [result, branchScope] = await Promise.all([
    getCashboxes(),
    resolveBranchScope({
      userId: session.user.id,
      businessId: session.user.businessId,
      role: session.user.role,
    }),
  ]);
  const cashboxes = result.success ? result.data ?? [] : [];

  return (
    <div className="flex flex-col w-full min-h-[80vh] p-4 md:p-8 max-w-6xl mx-auto">
      <CashboxesManager
        cashboxes={cashboxes}
        branchesEnabled={branchScope.featureEnabled}
        selectedBranchId={branchScope.branchId}
        selectedBranchName={branchScope.branchName}
      />
    </div>
  );
}
