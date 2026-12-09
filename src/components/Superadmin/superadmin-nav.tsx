"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, LayoutDashboard, Layers, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/superadmin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/superadmin/businesses", label: "Negocios", icon: Building2 },
  { href: "/superadmin/fiscal", label: "Salud fiscal", icon: Activity },
  { href: "/superadmin/plans", label: "Planes", icon: Layers },
  { href: "/superadmin/features", label: "Features", icon: SlidersHorizontal },
];

export function SuperadminNav() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-14 z-40 flex w-full shrink-0 flex-col border-b border-gray-200 bg-white text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 md:fixed md:top-14 md:left-0 md:h-[calc(100dvh-3.5rem)] md:overflow-hidden md:w-64 md:border-b-0 md:border-r">
      <div className="px-5 py-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-400">Stockia</p>
        <p className="mt-1 text-lg font-black tracking-tight text-gray-900 dark:text-gray-100">Panel administrativo</p>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-y-auto md:overscroll-contain md:pb-0">
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden border-t border-gray-200 p-5 dark:border-gray-700 md:block">
        <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">Administración</p>
        <p className="mt-1 text-[11px] leading-relaxed text-gray-500 dark:text-gray-500">
          Solo superadministradores. Sin datos operativos de los negocios.
        </p>
      </div>
    </aside>
  );
}
