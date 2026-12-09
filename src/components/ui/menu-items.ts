import {
  BarChart3,
  BookOpen,
  Box,
  Calculator,
  FileText,
  LayoutGrid,
  Package,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface MenuItem {
  title: string;
  url: string;
  Icon: LucideIcon;
}

export function getMenuItems(
  businessSlug?: string | null,
  role?: string | null
): MenuItem[] {
  const items: MenuItem[] = [
    { url: "/newBill", title: "Facturar", Icon: FileText },
    { url: "/searchBill", title: "Consultar", Icon: Search },
    { url: "/stock/productDashboard", title: "Stock", Icon: Package },
    { url: "/account-ledger", title: "Fichero", Icon: BookOpen },
    { url: "/clients", title: "Clientes", Icon: Users },
    { url: "/cashRegister", title: "Caja", Icon: Calculator },
    { url: "/report", title: "Reportes", Icon: BarChart3 },
    {
      url: businessSlug ? `/${businessSlug}/catalogo` : "#",
      title: "Catálogo",
      Icon: LayoutGrid,
    },
  ];

  if (role === "ADMIN") {
    items.push(
      { url: "/admin/users", title: "Usuarios", Icon: Users },
      { url: "/admin/cashboxes", title: "Cajas", Icon: Box },
      { url: "/admin/settings", title: "Configuración", Icon: Settings }
    );
  }

  return items;
}
