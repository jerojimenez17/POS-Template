
import Link from "next/link";
import { requireSuperAdminPage } from "@/lib/superadmin";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireSuperAdminPage();

  return (
    <div className="flex h-screen bg-gray-100">
        {/* Placeholder for Sidebar */}
      <aside className="hidden w-64 flex-col bg-slate-900 text-white md:flex">
         <div className="p-4 text-xl font-bold">Super Admin</div>
         <nav className="flex-1 p-2">
            <Link href="/superadmin/dashboard" className="block rounded p-2 hover:bg-slate-800">Usuarios</Link>
            <Link href="/superadmin/businesses" className="block rounded p-2 hover:bg-slate-800">Negocios</Link>
            <Link href="/superadmin/plans" className="block rounded p-2 hover:bg-slate-800">Planes</Link>
         </nav>
      </aside>
      <main className="flex-1 overflow-auto p-8 text-black">
        {children}
      </main>
    </div>
  );
}
