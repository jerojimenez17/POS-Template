import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  CreditCard,
  Layers,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

type Dashboard = {
  businesses_count: number;
  active_businesses: number;
  users_count: number;
  admin_count: number;
  plans_count: number;
  active_plans: number;
  billed_total: string;
  plans: Array<{
    plan_name: string;
    businesses_count: number;
    users_count: number;
  }>;
};

const money = (value: string) =>
  `$${Number(value).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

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
  tone?: "default" | "green" | "blue" | "amber";
}) {
  const toneClass = {
    default: "border-border bg-card",
    green: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30",
    blue: "border-blue-200 bg-blue-50/60 dark:border-blue-900/60 dark:bg-blue-950/30",
    amber: "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30",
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

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Administración</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">Resumen de la plataforma</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Estado general de negocios, administradores, planes y facturación agregada de la plataforma.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/superadmin/businesses">
                <Building2 className="mr-2 h-4 w-4" /> Negocios
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/superadmin/plans">
                <Layers className="mr-2 h-4 w-4" /> Planes
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Negocios" value={String(data.businesses_count)} hint={`${data.active_businesses} activos`} icon={Building2} tone="blue" />
        <Metric label="Usuarios" value={String(data.users_count)} hint={`${data.admin_count} administradores`} icon={Users} tone="green" />
        <Metric label="Planes" value={String(data.plans_count)} hint={`${data.active_plans} activos`} icon={Layers} tone="amber" />
        <Metric label="Total facturado" value={money(data.billed_total)} hint="Ventas cobradas de todos los negocios" icon={Wallet} tone="green" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" /> Distribución por plan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Negocios</TableHead>
                  <TableHead className="text-right">Usuarios</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.plans.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                      No hay planes configurados.
                    </TableCell>
                  </TableRow>
                ) : data.plans.map((plan) => (
                  <TableRow key={plan.plan_name}>
                    <TableCell className="font-medium">{plan.plan_name}</TableCell>
                    <TableCell className="text-right tabular-nums">{plan.businesses_count}</TableCell>
                    <TableCell className="text-right tabular-nums">{plan.users_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" /> Accesos rápidos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button asChild variant="outline" className="w-full justify-between">
              <Link href="/superadmin/businesses">
                Administrar negocios <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <Link href="/superadmin/plans">
                Administrar planes <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <CreditCard className="h-4 w-4" /> Facturación agregada
              </div>
              <p className="mt-1">El total mostrado suma ventas cobradas de todos los negocios.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
