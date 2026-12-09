export type LimitStatus =
  | "ok"
  | "warning"
  | "critical"
  | "exceeded"
  | "unlimited";

export type UsageSeverity = "warning" | "critical" | "exceeded";

export interface LimitUsage {
  key: string;
  label: string;
  used: number;
  limit: number | null;
  unit: "count" | "currency";
  percent: number;
  status: LimitStatus;
  message: string;
}

export interface UsageAlert {
  key: string;
  label: string;
  used: number;
  limit: number;
  percent: number;
  severity: UsageSeverity;
  message: string;
}

export interface BusinessUsage {
  business_id: string;
  business_name: string;
  plan: string;
  generated_at: string;
  limits: LimitUsage[];
  alerts: UsageAlert[];
}

export interface AdminUsageAlert extends UsageAlert {
  business_id: string;
  business_name: string;
}

export interface AdminUsageSummary {
  products: number;
  clients: number;
  cashboxes: number;
  sales_today: number;
  revenue_today: string;
  alerts_warning: number;
  alerts_critical: number;
  alerts_exceeded: number;
}

export interface FeatureAdoption {
  key: string;
  label: string;
  enabled_businesses: number;
  total_businesses: number;
  percent: number;
}
