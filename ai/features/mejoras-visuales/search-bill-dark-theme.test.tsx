import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SalesTable from "@/components/Billing/SalesTable";

vi.mock("@/context/FiltersContext/FiltersContext", async () => {
  const { createContext } = await import("react");
  const field = { active: false, filter: "", date: new Date(0) };
  return {
    FiltersContext: createContext({
      filtersState: {
        FacturaC: field,
        Remito: field,
        Debito: field,
        UnPago: field,
        Ahora3: field,
        Ahora6: field,
        Transferencia: field,
        Efectivo: field,
        CuentaDNI: field,
        Seller: field,
        startDate: { active: false, date: new Date(0) },
        endDate: { active: false, date: new Date(0) },
      },
      seller: vi.fn(),
    }),
  };
});

vi.mock("@/components/Billing/SaleAccordion", () => ({
  default: ({ sale }: { sale: { id: string } }) => <div data-testid={`sale-${sale.id}`} />,
}));
vi.mock("@/components/Billing/PrintableTable", () => ({ default: () => null }));
vi.mock("@/lib/pusher-client", () => ({
  pusherClient: { subscribe: vi.fn(() => ({ bind: vi.fn(), unbind: vi.fn() })) },
}));
vi.mock("@/actions/sales/get-sales", () => ({
  getSalesAction: vi.fn().mockResolvedValue({ sales: [], nextCursor: null }),
}));
vi.mock("@/lib/utils/bill-type", () => ({ isAFIPAuthorized: vi.fn(() => true) }));
vi.mock("lucide-react", () => ({
  ChevronLeft: () => <span />, ChevronRight: () => <span />, ChevronDown: () => <span />,
  Eye: () => <span />,
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button className={className} {...props}>{children}</button>
  ),
}));
vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children, className }: { children: React.ReactNode; className?: string }) => <button className={className}>{children}</button>,
  SelectValue: () => <span />,
  SelectContent: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  SelectItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe("searchBill: dark theme visual contract", () => {
  it("uses semantic light/dark surfaces and text for the table summary and pagination", async () => {
    render(<SalesTable sales={[]} nextCursor={null} session={null} />);

    const summaryLabel = screen.getByText("Total cargado");
    const summary = summaryLabel.parentElement;
    const pageSizeLabel = await screen.findByText(/Filas por página/);
    const pagination = pageSizeLabel.parentElement?.parentElement;

    expect(summaryLabel).toHaveClass("text-[#526579]", "dark:text-slate-300");
    expect(summary?.querySelector("p")).toHaveClass("text-[#142438]", "dark:text-slate-50");
    expect(summary?.textContent).toContain("$0,00");
    expect(pagination).toHaveClass("bg-white", "dark:bg-slate-900");
    expect(pageSizeLabel).toHaveClass("text-slate-700", "dark:text-slate-200");
  });

  it("keeps the empty state and header readable in both themes", async () => {
    render(<SalesTable sales={[]} nextCursor={null} session={null} />);

    const header = screen.getByRole("columnheader", { name: "Venta" }).parentElement;
    expect(header).toHaveClass("bg-slate-50", "dark:bg-slate-800", "text-slate-700", "dark:text-slate-200");

    const resultsSurface = screen.getByRole("region", { name: "Tabla de resultados de ventas" }).parentElement;
    expect(resultsSurface).toHaveClass("bg-white", "dark:bg-slate-900");

    const emptyState = (await screen.findByText(/No se encontraron ventas/)).closest("td");
    expect(emptyState).toHaveClass("text-slate-600", "dark:text-slate-300");
  });
});
