"use client";

import { useId } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ReportDocumentTotals, ReportDocumentType, ReportSeriesPoint } from "@/types/report";

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

const currencyFormat = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactCurrencyFormat = new Intl.NumberFormat("es-AR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const formatCurrency = (value: number) => `$${currencyFormat.format(value)}`;

const DOCUMENT_TYPES: ReportDocumentType[] = [
  "INVOICE_A",
  "INVOICE_B",
  "INVOICE_C",
  "REMITO",
  "UNKNOWN",
];

const DOCUMENT_PRESENTATION: Record<ReportDocumentType, {
  label: string;
  category: string;
  color: string;
}> = {
  INVOICE_A: { label: "Factura A", category: "Fiscal", color: CHART_COLORS[0] },
  INVOICE_B: { label: "Factura B", category: "Fiscal", color: CHART_COLORS[1] },
  INVOICE_C: { label: "Factura C", category: "Fiscal", color: CHART_COLORS[2] },
  REMITO: { label: "Remito", category: "No fiscal", color: CHART_COLORS[3] },
  UNKNOWN: { label: "Sin clasificar", category: "No determinado", color: "hsl(var(--muted-foreground))" },
};

interface DocumentBreakdownChartProps {
  totals: ReportDocumentTotals;
}

export function DocumentBreakdownChart({ totals }: DocumentBreakdownChartProps) {
  const captionId = useId();
  const invoiceAmount = totals.INVOICE_A.amount + totals.INVOICE_B.amount + totals.INVOICE_C.amount;
  const data = DOCUMENT_TYPES
    .filter((type) => type !== "UNKNOWN" || totals.UNKNOWN.count > 0)
    .map((type) => ({
      type,
      label: DOCUMENT_PRESENTATION[type].label,
      category: DOCUMENT_PRESENTATION[type].category,
      color: DOCUMENT_PRESENTATION[type].color,
      amount: totals[type].amount,
      count: totals[type].count,
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ventas por tipo de comprobante</CardTitle>
        <CardDescription>
          Facturas A, B y C se identifican como ventas fiscales; los remitos se muestran aparte como no fiscales.
          El gráfico compara importes de ventas y no calcula impuestos liquidados.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900 dark:bg-blue-950/30">
            <p className="text-sm font-medium text-foreground">Facturas A/B/C · Fiscal</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatCurrency(invoiceAmount)}</p>
          </div>
          <div className="rounded-md border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900 dark:bg-amber-950/30">
            <p className="text-sm font-medium text-foreground">Remitos · No fiscal</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatCurrency(totals.REMITO.amount)}</p>
          </div>
        </div>

        <figure aria-labelledby={captionId} className="min-w-0">
          <figcaption id={captionId} className="sr-only">
            Importe de ventas por Factura A, Factura B, Factura C, Remito y registros sin clasificar. La tabla incluye importes y cantidad de operaciones.
          </figcaption>
          <div aria-hidden="true" className="h-[260px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(value: number) => `$${compactCurrencyFormat.format(value)}`}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={112}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value))}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    borderColor: "hsl(var(--border))",
                    color: "hsl(var(--popover-foreground))",
                  }}
                />
                <Bar dataKey="amount" name="Importe" radius={[0, 3, 3, 0]} maxBarSize={28}>
                  {data.map((entry) => (
                    <Cell key={entry.type} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>

        <details className="rounded-md border px-3 py-2 text-sm">
          <summary className="cursor-pointer font-medium">Ver importes y operaciones por comprobante</summary>
          <div
            className="mt-3 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Tabla de ventas por tipo de comprobante"
          >
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Importes y cantidad de ventas por clase de comprobante.</caption>
              <thead>
                <tr className="border-b">
                  <th scope="col" className="px-2 py-2 font-medium">Comprobante</th>
                  <th scope="col" className="px-2 py-2 font-medium">Clasificación</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">Operaciones</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">Importe</th>
                </tr>
              </thead>
              <tbody>
                {data.map((entry) => (
                  <tr key={entry.type} className="border-b last:border-0">
                    <th scope="row" className="px-2 py-2 font-normal">{entry.label}</th>
                    <td className="px-2 py-2">{entry.category}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{entry.count}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(entry.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

interface PaymentMethodChartProps {
  paymentMethods: Record<string, number>;
}

export function PaymentMethodChart({ paymentMethods }: PaymentMethodChartProps) {
  const captionId = useId();
  const data = Object.entries(paymentMethods)
    .filter(([, amount]) => Number.isFinite(amount) && amount > 0)
    .map(([name, value]) => ({ name, value }));

  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No hay montos positivos para graficar en este período.
      </p>
    );
  }

  return (
    <figure aria-labelledby={captionId} className="min-w-0">
      <figcaption id={captionId} className="sr-only">
        Distribución de los importes cobrados por método de pago. La tabla de canales de pago muestra los valores exactos.
      </figcaption>
      <div aria-hidden="true" className="h-[220px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="45%"
              innerRadius={48}
              outerRadius={78}
              paddingAngle={2}
              stroke="hsl(var(--card))"
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatCurrency(Number(value))}
              contentStyle={{
                backgroundColor: "hsl(var(--popover))",
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--popover-foreground))",
              }}
            />
            <Legend
              verticalAlign="bottom"
              height={32}
              formatter={(value) => <span className="text-xs text-foreground">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

interface SalesTrendChartProps {
  period: "monthly" | "yearly";
  data: ReportSeriesPoint[];
}

function formatPeriodLabel(period: string, granularity: "day" | "month") {
  const date = parseISO(granularity === "day" ? period : `${period}-01`);
  return format(date, granularity === "day" ? "d MMM" : "MMM", { locale: es });
}

export function SalesTrendChart({ period, data }: SalesTrendChartProps) {
  const captionId = useId();
  const granularity = period === "monthly" ? "day" : "month";
  const title = period === "monthly" ? "Ventas y devoluciones por día" : "Ventas y devoluciones por mes";
  const description = period === "monthly"
    ? "Importes diarios del mes seleccionado."
    : "Importes mensuales del año seleccionado.";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description} Los importes de devoluciones se muestran como valores positivos.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <figure aria-labelledby={captionId} className="min-w-0">
          <figcaption id={captionId} className="sr-only">
            Gráfico de ventas y devoluciones para el período elegido. Use la tabla de datos para consultar los importes exactos.
          </figcaption>
          <div aria-hidden="true" className="h-[280px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="period"
                  tickFormatter={(value: string) => formatPeriodLabel(value, granularity)}
                  minTickGap={16}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                  tickLine={false}
                />
                <YAxis
                  width={72}
                  tickFormatter={(value: number) => `$${compactCurrencyFormat.format(value)}`}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(value) => formatPeriodLabel(String(value), granularity)}
                  formatter={(value, name) => [formatCurrency(Number(value)), String(name)]}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    borderColor: "hsl(var(--border))",
                    color: "hsl(var(--popover-foreground))",
                  }}
                />
                <Legend formatter={(value) => <span className="text-sm text-foreground">{value}</span>} />
                <Bar
                  dataKey="sales"
                  name="Ventas"
                  fill={CHART_COLORS[1]}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="returns"
                  name="Devoluciones"
                  fill={CHART_COLORS[2]}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>

        <details className="rounded-md border px-3 py-2 text-sm">
          <summary className="cursor-pointer font-medium">Ver datos del gráfico en una tabla</summary>
          <div
            className="mt-3 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label={`Tabla de datos: ${title}`}
          >
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr className="border-b">
                  <th scope="col" className="px-2 py-2 font-medium">Período</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">Ventas</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">Devoluciones</th>
                </tr>
              </thead>
              <tbody>
                {data.map((point) => (
                  <tr key={point.period} className="border-b last:border-0">
                    <th scope="row" className="px-2 py-2 font-normal capitalize">
                      {formatPeriodLabel(point.period, granularity)}
                    </th>
                    <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(point.sales)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(point.returns)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
