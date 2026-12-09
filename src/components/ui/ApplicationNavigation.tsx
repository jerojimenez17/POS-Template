"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Menu } from "lucide-react";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getMenuItems, type MenuItem } from "@/components/ui/menu-items";
import { cn } from "@/lib/utils";

function isCurrentRoute(pathname: string, href: string) {
  return href !== "#" && (pathname === href || pathname.startsWith(`${href}/`));
}

function NavigationLinks({
  items,
  pathname,
  onNavigate,
}: {
  items: MenuItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navegación principal">
      <ul className="space-y-1">
        <li>
          <Link
            href="/"
            onClick={onNavigate}
            className="group flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <ArrowLeft aria-hidden="true" className="size-[18px] text-slate-400 group-hover:text-sky-300" />
            Inicio
          </Link>
        </li>
        {items.map(({ title, url, Icon }) => {
          const current = isCurrentRoute(pathname, url);

          return (
            <li key={title}>
              {url === "#" ? (
                <span
                  aria-disabled="true"
                  className="flex min-h-11 cursor-not-allowed items-center gap-3 rounded-md px-3 text-sm font-medium text-slate-500"
                >
                  <Icon aria-hidden="true" className="size-[18px]" />
                  {title}
                </span>
              ) : (
                <Link
                  href={url}
                  onClick={onNavigate}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "group relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400",
                    current
                      ? "bg-sky-400/10 text-sky-300 before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-sky-400"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-[18px]",
                      current ? "text-sky-300" : "text-slate-400 group-hover:text-sky-300"
                    )}
                  />
                  {title}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SidebarContent({
  items,
  pathname,
  onNavigate,
}: {
  items: MenuItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-slate-950 px-3 py-5 text-slate-100">
      <Link
        href="/"
        onClick={onNavigate}
        className="mb-7 flex items-center gap-3 rounded-md px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        <span className="grid size-9 place-items-center rounded-lg bg-sky-400 font-bold text-slate-950">
          S
        </span>
        <span className="flex flex-col">
          <span className="text-sm font-semibold tracking-tight">Stock.ia</span>
          <span className="text-xs text-slate-400">Gestión del negocio</span>
        </span>
      </Link>

      <p className="mb-2 px-3 text-xs font-semibold text-slate-500">Secciones</p>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <NavigationLinks
          items={items}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  );
}

export function ApplicationNavigation({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const items = getMenuItems(
    session?.user?.businessSlug,
    session?.user?.role
  );
  const hasSidebar =
    Boolean(session) && items.some(({ url }) => isCurrentRoute(pathname, url));

  if (!hasSidebar) {
    return <>{children}</>;
  }

  const currentTitle =
    items.find(({ url }) => isCurrentRoute(pathname, url))?.title ?? "Secciones";

  return (
    <div className="min-h-[calc(100dvh-3rem)]">
      <div className="flex min-h-[calc(100dvh-3rem)]">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 self-start border-r border-slate-800 lg:block">
          <SidebarContent items={items} pathname={pathname} />
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex h-12 items-center border-b border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-gray-800 lg:hidden">
            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  aria-label="Abrir navegación"
                  className="inline-flex size-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Menu aria-hidden="true" className="size-5" />
                </button>
              </DialogTrigger>
              <DialogContent className="left-0 top-0 h-dvh w-72 max-w-[calc(100%-2rem)] translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-none border-0 p-0 sm:max-w-none">
                <DialogHeader className="sr-only">
                  <DialogTitle>Navegación principal</DialogTitle>
                </DialogHeader>
                <SidebarContent
                  items={items}
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                />
              </DialogContent>
            </Dialog>
            <span className="ml-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
              {currentTitle}
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
