import {
  AlertTriangle,
  Boxes,
  Building2,
  CalendarClock,
  Layers,
  Package,
  Users,
} from "lucide-react";
import { FeatureAdoptionCard } from "@/components/Superadmin/feature-adoption-card";
import { PlanDistributionCard } from "@/components/Superadmin/plan-distribution-card";
import { SuperadminPageHeader } from "@/components/Superadmin/superadmin-page-header";
import type {
  AdminUsageAlert,
  AdminUsageSummary,
  FeatureAdoption,
} from "@/types/usage";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";

type UpcomingExpiration = {
  business_id: string;
  business_name: string;
  plan_name: string;
  expires_at: string;
};

type Dashboard = {
  businesses_count: number;
  active_businesses: number;
  users_count: number;
  admin_count: number;
  plans_count: number;
  active_plans: number;
  features_count: number;
  active_features: number;
  plans: Array<{
    plan_name: string;
    businesses_count: number;
    users_count: number;
    is_custom: boolean;
  }>;
  usage_summary: AdminUsageSummary;
  usage_alerts: AdminUsageAlert[];
  feature_adoption: FeatureAdoption[];
  upcoming_expirations: UpcomingExpiration[];
  upcoming_expirations_count: number;
};

const money = (value: string) =>
  `$${Number(value).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const count = (value: number) => value.toLocaleString("es-AR");

const shortDate = (value: string) =>
  new Date(value).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "short",
  });

const alertUsage = (alert: AdminUsageAlert) =>
  alert.key === "dailyRevenueLimit"
    ? `${money(String(alert.used))} / ${money(String(alert.limit))}`
    : `${count(alert.used)} / ${count(alert.limit)}`;

const severityClass: Record<AdminUsageAlert["severity"], string> = {
  warning:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  critical:
    "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300",
  exceeded:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
};

const severityText: Record<AdminUsageAlert["severity"], string> = {
  warning: "Aviso",
  critical: "Crítico",
  exceeded: "Excedido",
};

function Metric({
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
  tone?: "default" | "green" | "blue" | "amber" | "red";
}) {
  const toneClass = {
    default: "border-border bg-card",
    green: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30",
    blue: "border-blue-200 bg-blue-50/60 dark:border-blue-900/60 dark:bg-blue-950/30",
    amber: "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30",
    red: "border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/30",
  }[tone];

  return (
    <Card className={toneClass}>
      <CardContent className="p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-black tracking-tight">{value}</p>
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

export default async function SuperAdminDashboard() {
  await requireSuperAdminPage();
  const data = await apiFetch<Dashboard>("/admin/dashboard");
  const usersPerBusiness =
    data.businesses_count > 0
      ? (data.users_count / data.businesses_count).toFixed(1)
      : "0";
  const nextExpiration = data.upcoming_expirations[0] ?? null;

  return (
    <div className="space-y-6">
      <SuperadminPageHeader
        title="Señal operativa"
        description="Estado general de negocios, usuarios, planes, productos y alertas de la plataforma."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Negocios" value={String(data.businesses_count)} hint={`${data.active_businesses} activos`} icon={Building2} tone="blue" />
        <Metric label="Usuarios" value={String(data.users_count)} hint={`${data.admin_count} administradores`} icon={Users} tone="green" />
        <Metric label="Planes" value={String(data.plans_count)} hint={`${data.active_plans} activos`} icon={Layers} tone="amber" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric
          label="Productos"
          value={count(data.usage_summary.products)}
          hint={`${usersPerBusiness} usuarios por negocio`}
          icon={Package}
          tone="blue"
        />
        <Metric
          label="Cajas"
          value={count(data.usage_summary.cashboxes)}
          hint="Cajas operativas registradas"
          icon={Boxes}
          tone="amber"
        />
        <Metric
          label="Próximos vencimientos"
          value={count(data.upcoming_expirations_count)}
          hint={
            nextExpiration
              ? `${nextExpiration.business_name} · ${nextExpiration.plan_name} · ${shortDate(nextExpiration.expires_at)}`
              : "Sin vencimientos próximos"
          }
          icon={CalendarClock}
          tone={data.upcoming_expirations_count > 0 ? "amber" : "green"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <PlanDistributionCard plans={data.plans} />

        <FeatureAdoptionCard features={data.feature_adoption} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Alertas de límites
          </CardTitle>
          <CardDescription>
            Negocios con consumo desde 80% del límite contratado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Negocio</TableHead>
                <TableHead>Límite</TableHead>
                <TableHead className="text-right">Consumo (usado / límite)</TableHead>
                <TableHead className="text-right">Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.usage_alerts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Sin alertas de límites.
                  </TableCell>
                </TableRow>
              ) : data.usage_alerts.map((alert) => (
                <TableRow
                  key={`${alert.business_id}-${alert.key}-${alert.label}`}
                  title={alert.message}
                >
                  <TableCell className="max-w-[220px] truncate font-medium">
                    {alert.business_name}
                  </TableCell>
                  <TableCell>{alert.label}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {alertUsage(alert)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${severityClass[alert.severity]}`}>
                        {Math.round(alert.percent)}%
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {severityText[alert.severity]}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
