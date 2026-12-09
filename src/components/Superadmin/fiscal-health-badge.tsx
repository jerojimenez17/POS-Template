import { Badge } from "@/components/ui/badge";
import type { FiscalHealthState } from "@/actions/fiscal-health";

const STATE_CONFIG = {
  OK: { label: "OK", variant: "success" as const },
  ATENCION: { label: "Atención", variant: "warning" as const },
  CRITICO: { label: "Crítico", variant: "destructive" as const },
  SIN_DATOS: { label: "Sin datos", variant: "outline" as const },
};

export function FiscalHealthBadge({ state }: { state: FiscalHealthState }) {
  const config = STATE_CONFIG[state];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
