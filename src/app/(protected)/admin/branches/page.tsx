import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { BranchManagement } from "@/components/branches/BranchManagement";

export default async function BranchesAdminPage() {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId || session.user.role !== UserRole.ADMIN) redirect("/");

  const features = await db.businessFeatures.findUnique({
    where: { businessId },
    select: { hasBranches: true },
  });
  if (features?.hasBranches !== true) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Sucursales no habilitadas</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Pide al Superadmin que active esta función para tu negocio.
        </p>
      </main>
    );
  }

  const [branches, sellers] = await Promise.all([
    db.branch.findMany({
      where: { businessId },
      select: { id: true, name: true, isActive: true, createdAt: true },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    db.user.findMany({
      where: { businessId, role: UserRole.USER },
      select: {
        id: true,
        name: true,
        email: true,
        branchId: true,
        branch: { select: { name: true, isActive: true } },
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
    }),
  ]);

  return (
    <BranchManagement
      initialBranches={branches.map((branch) => ({ ...branch, createdAt: branch.createdAt.toISOString() }))}
      initialSellers={sellers}
    />
  );
}
