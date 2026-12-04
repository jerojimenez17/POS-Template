"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, LayoutDashboard, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/superadmin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/superadmin/businesses", label: "Negocios", icon: Building2 },
  { href: "/superadmin/plans", label: "Planes", icon: Layers },
];

export function SuperadminNav() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 z-40 flex w-full shrink-0 flex-col border-b border-slate-800 bg-slate-950 text-slate-100 md:fixed md:inset-y-0 md:left-0 md:h-screen md:w-64 md:border-b-0 md:border-r">
      <div className="px-5 py-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-blue-400">Stockia</p>
        <p className="mt-1 text-lg font-black tracking-tight">Superadmin</p>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-blue-500/15 text-blue-300"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden border-t border-slate-800 p-5 md:block">
        <p className="text-xs font-semibold text-slate-300">Administraci?n</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Solo superadministradores. Sin datos operativos de los negocios.
        </p>
      </div>
    </aside>
  );
}
