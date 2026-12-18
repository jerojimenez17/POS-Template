export type { PlanInput } from "@/schemas/plan-actions";

export interface FeatureDefinition {
  id: string;
  key: string;
  label: string;
  description: string;
  kind: "boolean" | "limit";
  group: string;
  default: unknown;
  is_active: boolean;
  display_order: number;
}

export interface FeatureCatalog {
  features: FeatureDefinition[];
  limits: FeatureDefinition[];
}

export interface PlanRecord {
  id: string;
  name: string;
  description: string | null;
  features: Record<string, unknown>;
  limits: Record<string, unknown>;
  is_active: boolean;
  is_default: boolean;
  is_custom: boolean;
  businesses_count: number;
  users_count: number;
  display_order: number;
  created_at: string;
  updated_at: string;
}
