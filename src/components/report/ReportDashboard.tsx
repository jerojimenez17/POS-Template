"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format, startOfMonth } from "date-fns";
import {
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CreditCard,
  Package,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getRankingsAction,
  getReportOverviewAction,
  type RankingRow,
  type ReportOverviewDay,
} from "@/actions/sales/report";

export interface ReportDashboardData {
  totalSales: number;
  orderCount: number;
  totalDiscounts: number;
  totalReturns: number;
  returnCount: number;
  netTotal: number;
  fiscalSales: number;
  fiscalOrderCount: number;
  remitoSales: number;
  remitoOrderCount: number;
  paymentMethods: Record<string, number>;
  days: ReportOverviewDay[];
  stockMovementCount: number;
  stockActivity: { ins: Array<{ quantity: number }>; outs: Array<{ quantity: number }> };
}

const money = (value: number) =>
  `$${value.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const toInputDate = (date: Date) => format(date, "yyyy-MM-dd");
const fromInputDate = (value: string, endOfDay = false) => {
  const parsed = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "green" | "amber" | "red";
}) {
  const toneClass = {
    default: "border-border bg-card",
    green: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30",
    amber: "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30",
    red: "border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30",
  }[tone];

  return (
    <Card className={toneClass}>
      <CardContent className="p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-2 truncate text-2xl font-black tracking-tight">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
          </div>
          <div className="rounded-lg bg-background/80 p-2 text-muted-foreground shadow-sm">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PaymentChart({ methods }: { methods: Record<string, number> }) {
  const entries = Object.entries(methods).sort(([, left], [, right]) => right - left);
  const max = Math.max(...entries.map(([, value]) => value), 1);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <CreditCard className="h-4 w-4 text-primary" /> Ventas por medio de pago
        </CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No hay ventas en el período.</p>
        ) : (
          <div className="flex h-52 items-end gap-3 overflow-x-auto border-b border-border px-1 pb-3">
            {entries.map(([method, value]) => (
              <div key={method} className="flex h-full min-w-14 flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">{money(value)}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="mx-auto w-full max-w-12 rounded-t-md bg-primary transition-all"
                    style={{ height: `${Math.max(3, (value / max) * 100)}%` }}
                    title={`${method}: ${money(value)}`}
                  />
                </div>
                <span className="w-full truncate text-center text-[10px] font-medium" title={method}>{method}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FiscalSplit({
  fiscalSales,
  fiscalOrderCount,
  remitoSales,
  remitoOrderCount,
}: {
  fiscalSales: number;
  fiscalOrderCount: number;
  remitoSales: number;
  remitoOrderCount: number;
}) {
  const total = fiscalSales + remitoSales;
  const fiscalPercentage = total > 0 ? (fiscalSales / total) * 100 : 0;
  const gradient = total > 0
    ? `conic-gradient(#2563eb 0 ${fiscalPercentage}%, #f59e0b ${fiscalPercentage}% 100%)`
    : "conic-gradient(#e2e8f0 0 100%)";

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Receipt className="h-4 w-4 text-primary" /> Facturación del período
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative h-32 w-32 shrink-0 rounded-full" style={{ background: gradient }}>
            <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-card">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Total</span>
              <span className="text-sm font-black">{money(total)}</span>
            </div>
          </div>
          <div className="w-full space-y-3 text-sm">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Ventas fiscales</span>
                <span className="font-semibold tabular-nums">{money(fiscalSales)}</span>
              </div>
              <p className="ml-4 text-xs text-muted-foreground">{fiscalOrderCount} comprobantes</p>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Remitos</span>
                <span className="font-semibold tabular-nums">{money(remitoSales)}</span>
              </div>
              <p className="ml-4 text-xs text-muted-foreground">{remitoOrderCount} comprobantes</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TopProducts({ rows }: { rows: RankingRow[] }) {
  const max = Math.max(...rows.map((row) => row.totalIncome), 1);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-primary" /> Más vendidos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sin ventas para calcular el ranking.</p>
        ) : rows.map((row, index) => (
          <div key={row.productId} className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">{row.description || row.code || "Producto"}</span>
                <span className="shrink-0 font-semibold tabular-nums">{money(row.totalIncome)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.max(3, (row.totalIncome / max) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">{row.quantity} unidades</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function TrendChart({ days }: { days: ReportOverviewDay[] }) {
  const visible = days.length > 31 ? days.slice(-31) : days;
  const max = Math.max(...visible.map((day) => day.sales), 1);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarDays className="h-4 w-4 text-primary" /> Evoluci?n de ventas
        </CardTitle>
      </CardHeader>
      <CardContent>
        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sin ventas en el per?odo.</p>
        ) : (
          <div className="flex h-48 items-end gap-1 overflow-x-auto border-b border-border px-1 pb-2">
            {visible.map((day) => (
              <div key={day.date} className="flex h-full min-w-[8px] flex-1 flex-col items-center justify-end gap-1" title={`${format(new Date(`${day.date}T12:00:00`), "dd/MM")}: ${money(day.sales)}`}>
                <div
                  className="w-full max-w-8 rounded-t-sm bg-emerald-500/80"
                  style={{ height: `${Math.max(2, (day.sales / max) * 100)}%` }}
                />
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
          <span>{visible[0] ? format(new Date(`${visible[0].date}T12:00:00`), "dd/MM") : ""}</span>
          <span>{visible[visible.length - 1] ? format(new Date(`${visible[visible.length - 1].date}T12:00:00`), "dd/MM") : ""}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ReportDashboard() {
  const today = new Date();
  const [from, setFrom] = useState(() => toInputDate(startOfMonth(today)));
  const [to, setTo] = useState(() => toInputDate(today));
  const [report, setReport] = useState<ReportDashboardData | null>(null);
  const [rankings, setRankings] = useState<RankingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const start = fromInputDate(from);
    const end = fromInputDate(to, true);
    if (!start || !end || start > end) {
      setError("El rango de fechas no es válido.");
      setLoading(false);
      return;
    }

    let active = true;
    // The effect coordinates the async report read; state is reset before it starts.
    setLoading(true);
    setError(null);

    Promise.all([
      getReportOverviewAction(start, end),
      getRankingsAction(end.getFullYear(), end.getMonth() + 1, 8),
    ])
      .then(([reportResult, rankingResult]) => {
        if (!active) return;
        if (!reportResult.success) {
          setError(reportResult.error ?? "No se pudo cargar el reporte.");
          setReport(null);
          return;
        }
        setReport(reportResult.data as ReportDashboardData);
        if (rankingResult.success) setRankings(rankingResult.data);
        else setRankings([]);
      })
      .catch(() => {
        if (active) setError("No se pudo cargar el reporte.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [from, to, reload]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const ticketAverage = useMemo(() => {
    if (!report || report.orderCount === 0) return 0;
    return report.netTotal / report.orderCount;
  }, [report]);

  const stockOut = report?.stockActivity?.outs.reduce((total, item) => total + Number(item.quantity), 0) ?? 0;
  const stockIn = report?.stockActivity?.ins.reduce((total, item) => total + Number(item.quantity), 0) ?? 0;

  const salesHref = `/searchBill?${new URLSearchParams({
    from,
    to,
    showAll: "true",
  }).toString()}`;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Panel de control</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight">Resumen del negocio</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ventas, cobros, devoluciones y productos del período seleccionado.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Desde
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="mt-1 block rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm"
              />
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Hasta
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="mt-1 block rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm"
              />
            </label>
            <Button type="button" variant="outline" onClick={() => setReload((value) => value + 1)} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
            </Button>
            <Button asChild>
              <Link href={salesHref}>
                <Receipt className="mr-2 h-4 w-4" /> Ver ventas
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Cargando métricas del período…
        </div>
      ) : error ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive sm:flex-row sm:items-center">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)}>
            Reintentar
          </Button>
        </div>
      ) : report ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Ventas netas" value={money(report.netTotal)} hint={`${report.orderCount} tickets`} icon={ShoppingBag} tone="green" />
            <MetricCard label="Ticket promedio" value={money(ticketAverage)} hint="Por operación" icon={BarChart3} />
            <MetricCard label="Descuentos" value={money(report.totalDiscounts)} hint="Aplicados en el período" icon={Package} tone="amber" />
            <MetricCard label="Devoluciones" value={money(report.totalReturns)} hint={`${report.returnCount} operaciones`} icon={RotateCcw} tone="red" />
          </div>

          <TrendChart days={report.days} />

          <div className="grid gap-4 lg:grid-cols-3">
            <PaymentChart methods={report.paymentMethods} />
            <FiscalSplit
              fiscalSales={report.fiscalSales}
              fiscalOrderCount={report.fiscalOrderCount}
              remitoSales={report.remitoSales}
              remitoOrderCount={report.remitoOrderCount}
            />
            <TopProducts rows={rankings} />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarDays className="h-4 w-4 text-primary" /> Actividad
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Tickets</span><span className="font-semibold">{report.orderCount}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Ventas brutas</span><span className="font-semibold">{money(report.totalSales)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Neto</span><span className="font-semibold text-emerald-600">{money(report.netTotal)}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Package className="h-4 w-4 text-primary" /> Stock en el período
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Unidades vendidas</span><span className="font-semibold">{stockOut}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Ingresos / ajustes</span><span className="font-semibold text-emerald-600">{stockIn}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Movimientos</span><span className="font-semibold">{report.stockMovementCount}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Acción rápida</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">Revisá el detalle operativo detrás de estas métricas.</p>
                <Button asChild className="w-full">
                  <Link href={salesHref}>
                    Abrir ventas <ArrowUpRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
