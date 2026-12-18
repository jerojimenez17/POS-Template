import { Layers } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface DashboardPlanRow {
  plan_name: string;
  businesses_count: number;
  users_count: number;
  is_custom: boolean;
}

export function PlanDistributionCard({
  plans,
}: {
  plans: DashboardPlanRow[];
}) {
  const globalPlans = plans.filter((plan) => !plan.is_custom);
  const customPlans = plans.filter((plan) => plan.is_custom);
  const customBusinesses = customPlans.reduce(
    (total, plan) => total + plan.businesses_count,
    0,
  );
  const customUsers = customPlans.reduce(
    (total, plan) => total + plan.users_count,
    0,
  );
  const maxBusinesses = Math.max(
    1,
    ...globalPlans.map((plan) => plan.businesses_count),
    customBusinesses,
  );

  const barWidth = (count: number) =>
    count > 0 ? `${Math.max(4, Math.round((count / maxBusinesses) * 100))}%` : "0%";

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Layers className="h-4 w-4 text-primary" /> Distribución de planes
        </CardTitle>
        <CardDescription>
          Negocios y usuarios por plan. Los planes personalizados se agrupan para evitar ruido.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {plans.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No hay planes configurados.
          </p>
        ) : (
          <div className="space-y-2.5">
            {globalPlans.map((plan) => (
              <div
                key={plan.plan_name}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5"
              >
                <div className="w-32 min-w-0 sm:w-40">
                  <p className="truncate text-sm font-semibold">{plan.plan_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {plan.businesses_count} {plan.businesses_count === 1 ? "negocio" : "negocios"}
                  </p>
                </div>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: barWidth(plan.businesses_count) }}
                  />
                </div>
                <div className="w-20 text-right text-xs tabular-nums text-muted-foreground sm:w-24">
                  {plan.users_count} usuarios
                </div>
              </div>
            ))}

            {customPlans.length > 0 ? (
              <div
                className="group relative"
                title={customPlans
                  .map(
                    (plan) =>
                      `${plan.plan_name}: ${plan.businesses_count} negocios, ${plan.users_count} usuarios`,
                  )
                  .join("\n")}
              >
                <div className="flex items-center gap-3 rounded-xl border border-violet-200 bg-violet-50/60 px-3 py-2.5 dark:border-violet-900/60 dark:bg-violet-950/25">
                  <div className="w-32 min-w-0 sm:w-40">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-violet-800 dark:text-violet-200">
                      Personalizados
                      <span className="rounded-full border border-violet-300 bg-background/70 px-1.5 text-[10px] font-bold text-violet-700 dark:border-violet-800 dark:text-violet-300">
                        {customPlans.length}
                      </span>
                    </p>
                    <p className="text-xs text-violet-700/80 dark:text-violet-300/80">
                      {customBusinesses} {customBusinesses === 1 ? "negocio" : "negocios"}
                    </p>
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-violet-200/70 dark:bg-violet-950">
                    <div
                      className="h-full rounded-full bg-violet-500 transition-all"
                      style={{ width: barWidth(customBusinesses) }}
                    />
                  </div>
                  <div className="w-20 text-right text-xs tabular-nums text-violet-700 dark:text-violet-300 sm:w-24">
                    {customUsers} usuarios
                  </div>
                </div>

                <div className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-80 rounded-xl border border-border bg-popover p-3 text-popover-foreground opacity-0 shadow-xl transition-all duration-150 group-hover:visible group-hover:opacity-100">
                  <p className="text-xs font-bold uppercase tracking-wide text-violet-600 dark:text-violet-300">
                    Planes personalizados
                  </p>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {customPlans.map((plan) => (
                      <div key={plan.plan_name} className="flex items-start justify-between gap-3 text-xs">
                        <span className="min-w-0 truncate font-medium">{plan.plan_name}</span>
                        <span className="shrink-0 text-muted-foreground">
                          {plan.businesses_count} neg · {plan.users_count} usr
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
