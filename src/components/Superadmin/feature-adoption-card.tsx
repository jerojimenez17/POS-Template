import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { FeatureAdoption } from "@/types/usage";

export function FeatureAdoptionCard({
  features,
}: {
  features: FeatureAdoption[];
}) {
  const sorted = [...features].sort(
    (a, b) => b.percent - a.percent || a.label.localeCompare(b.label),
  );
  const average =
    features.length > 0
      ? Math.round(
          features.reduce((total, feature) => total + feature.percent, 0) /
            features.length,
        )
      : 0;

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" /> Adopción por feature
            </CardTitle>
            <CardDescription>
              Negocios con la feature habilitada en su plan.
            </CardDescription>
          </div>
          <Badge variant="outline" className="shrink-0 tabular-nums">
            {average}% prom.
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No hay features activas.
          </p>
        ) : (
          <div className="space-y-3">
            {sorted.map((feature) => (
              <div
                key={feature.key}
                className="space-y-1.5"
                title={`${feature.label}: ${feature.enabled_businesses} de ${feature.total_businesses} negocios`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium">{feature.label}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {feature.enabled_businesses}/{feature.total_businesses} ·{" "}
                    {feature.percent}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500 transition-all"
                    style={{ width: `${Math.min(100, feature.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
