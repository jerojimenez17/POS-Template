"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Gauge } from "lucide-react";
import { getBusinessUsageAction } from "@/actions/plan";
import type { BusinessUsage, UsageAlert } from "@/types/usage";

const severityClasses: Record<UsageAlert["severity"], string> = {
  warning:
    "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100",
  critical:
    "border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-100",
  exceeded:
    "border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100",
};

const severityLabel: Record<UsageAlert["severity"], string> = {
  warning: "Cerca del límite",
  critical: "Límite casi agotado",
  exceeded: "Límite alcanzado",
};

export const UsageAlertBanner = () => {
  const [usage, setUsage] = useState<BusinessUsage | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await getBusinessUsageAction();
      if (active) setUsage(result);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!usage || usage.alerts.length === 0) return null;

  return (
    <div className="mx-auto mb-4 w-full max-w-7xl px-4 pt-4">
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Gauge className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Uso del plan</p>
            <p className="text-xs text-muted-foreground">
              Revisá los límites que estás por alcanzar en el plan {usage.plan}.
            </p>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {usage.alerts.slice(0, 3).map((alert) => (
                <div
                  key={alert.key}
                  className={`rounded-lg border px-3 py-2 text-xs ${severityClasses[alert.severity]}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{alert.label}</span>
                    <span className="inline-flex items-center gap-1 font-bold">
                      <AlertTriangle className="h-3 w-3" />
                      {Math.round(alert.percent)}%
                    </span>
                  </div>
                  <p className="mt-1 opacity-80">{severityLabel[alert.severity]}</p>
                  <p className="mt-0.5 font-medium">{alert.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
