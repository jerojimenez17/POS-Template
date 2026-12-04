import { requireSuperAdminPage } from "@/lib/superadmin";
import { SuperadminNav } from "@/components/Superadmin/superadmin-nav";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireSuperAdminPage();

  return (
    <div className="min-h-screen bg-slate-50 text-foreground dark:bg-slate-950">
      <SuperadminNav />
      <main className="min-w-0 px-4 py-6 md:ml-64 md:h-dvh md:overflow-y-auto md:px-8 md:py-8">
        <div className="mx-auto w-full max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
