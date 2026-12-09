import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DocumentBreakdownChart, PaymentMethodChart, SalesTrendChart } from "@/components/reports/ReportCharts";
import type { ReportDocumentTotals } from "@/types/report";

vi.mock("recharts", () => ({
  Bar: () => null,
  BarChart: () => null,
  CartesianGrid: () => null,
  Cell: () => null,
  Legend: () => null,
  Pie: () => null,
  PieChart: () => null,
  ResponsiveContainer: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

describe("report charts", () => {
  it("provides an accessible description for payment composition", () => {
    render(<PaymentMethodChart paymentMethods={{ Efectivo: 1200, Tarjeta: 800 }} />);

    expect(screen.getByRole("figure")).toHaveAccessibleName(/distribución de los importes/i);
    expect(screen.getByText(/la tabla de canales de pago muestra los valores exactos/i)).toBeInTheDocument();
  });

  it("explains when there are no positive payment amounts to chart", () => {
    render(<PaymentMethodChart paymentMethods={{ Efectivo: 0, Tarjeta: -10 }} />);

    expect(screen.getByText(/no hay montos positivos para graficar/i)).toBeInTheDocument();
  });

  it("offers a semantic table for the monthly sales and returns chart", () => {
    render(
      <SalesTrendChart
        period="monthly"
        data={[{ period: "2026-06-01", sales: 1200, returns: 100 }]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Ventas y devoluciones por día" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("Ver datos del gráfico en una tabla"));

    expect(screen.getByRole("table", { name: "Ventas y devoluciones por día" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Ventas" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader")).toHaveTextContent("1 jun");
  });

  it("highlights fiscal invoice totals separately from non-fiscal remitos", () => {
    const totals: ReportDocumentTotals = {
      INVOICE_A: { amount: 1000, count: 2 },
      INVOICE_B: { amount: 500, count: 1 },
      INVOICE_C: { amount: 250, count: 1 },
      REMITO: { amount: 300, count: 3 },
      UNKNOWN: { amount: 25, count: 1 },
    };

    render(<DocumentBreakdownChart totals={totals} />);

    expect(screen.getByRole("heading", { name: "Ventas por tipo de comprobante" })).toBeInTheDocument();
    expect(screen.getByText("Facturas A/B/C · Fiscal")).toBeInTheDocument();
    expect(screen.getByText("Remitos · No fiscal")).toBeInTheDocument();
    expect(screen.getByText(/no calcula impuestos liquidados/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Ver importes y operaciones por comprobante"));

    expect(screen.getByRole("table", { name: "Importes y cantidad de ventas por clase de comprobante." })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Factura A" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Remito" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Sin clasificar" })).toBeInTheDocument();
  });
});
