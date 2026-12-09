export interface ResolvedFeatures {
  plan: string;
  hasAfipBilling: boolean;
  hasPublicCatalog: boolean;
  hasClientLedger: boolean;
  hasMultiCashbox: boolean;
  hasSupplierFilter: boolean;
  hasBudget: boolean;
  hasNegativeStock: boolean;
  hasProductImages: boolean;
  maxUsers: number;
  maxProducts: number;
  maxCashboxes: number;
  maxClients: number;
  dailySalesLimit: number;
  dailyProductsLimit: number;
  dailyClientsLimit: number;
  dailyRevenueLimit: number;
  maxProductImages: number;
}

export interface PlanSeed {
  name: string;
  description?: string;
  features: Omit<ResolvedFeatures, "plan" | "maxUsers" | "maxProducts" | "maxCashboxes" | "maxClients" | "dailySalesLimit" | "dailyProductsLimit" | "dailyClientsLimit" | "dailyRevenueLimit" | "maxProductImages">;
  limits: Pick<ResolvedFeatures, "maxUsers" | "maxProducts" | "maxCashboxes" | "maxClients" | "dailySalesLimit" | "dailyProductsLimit" | "dailyClientsLimit" | "dailyRevenueLimit" | "maxProductImages">;
  isDefault?: boolean;
  isActive?: boolean;
  displayOrder?: number;
}

export const PLAN_SEEDS: PlanSeed[] = [
  {
    name: "BASIC",
    description: "Plan básico para negocios pequeños",
    features: {
      hasAfipBilling: false,
      hasPublicCatalog: false,
      hasClientLedger: false,
      hasMultiCashbox: false,
      hasSupplierFilter: false,
      hasBudget: false,
      hasNegativeStock: false,
      hasProductImages: false,
    },
    limits: {
      maxUsers: 1,
      maxProducts: 100,
      maxCashboxes: 1,
      maxClients: 50,
      dailySalesLimit: 999999,
      dailyProductsLimit: 999999,
      dailyClientsLimit: 999999,
      dailyRevenueLimit: 999999999,
      maxProductImages: 3,
    },
    isDefault: true,
    displayOrder: 1,
  },
  {
    name: "PRO",
    description: "Plan profesional para negocios en crecimiento",
    features: {
      hasAfipBilling: true,
      hasPublicCatalog: true,
      hasClientLedger: true,
      hasMultiCashbox: true,
      hasSupplierFilter: true,
      hasBudget: true,
      hasNegativeStock: true,
      hasProductImages: true,
    },
    limits: {
      maxUsers: 5,
      maxProducts: 1000,
      maxCashboxes: 3,
      maxClients: 500,
      dailySalesLimit: 999999,
      dailyProductsLimit: 999999,
      dailyClientsLimit: 999999,
      dailyRevenueLimit: 999999999,
      maxProductImages: 10,
    },
    displayOrder: 2,
  },
  {
    name: "ENTERPRISE",
    description: "Plan empresarial sin límites",
    features: {
      hasAfipBilling: true,
      hasPublicCatalog: true,
      hasClientLedger: true,
      hasMultiCashbox: true,
      hasSupplierFilter: true,
      hasBudget: true,
      hasNegativeStock: true,
      hasProductImages: true,
    },
    limits: {
      maxUsers: 999999,
      maxProducts: 999999,
      maxCashboxes: 999999,
      maxClients: 999999,
      dailySalesLimit: 999999,
      dailyProductsLimit: 999999,
      dailyClientsLimit: 999999,
      dailyRevenueLimit: 999999999,
      maxProductImages: 20,
    },
    displayOrder: 3,
  },
  {
    name: "DEMO",
    description: "Plan de prueba gratuito por 30 días",
    features: {
      hasAfipBilling: true,
      hasPublicCatalog: true,
      hasClientLedger: true,
      hasMultiCashbox: true,
      hasSupplierFilter: true,
      hasBudget: true,
      hasNegativeStock: true,
      hasProductImages: true,
    },
    limits: {
      maxUsers: 2,
      maxProducts: 10,
      maxCashboxes: 2,
      maxClients: 2,
      dailySalesLimit: 3,
      dailyProductsLimit: 5,
      dailyClientsLimit: 2,
      dailyRevenueLimit: 999999999,
      maxProductImages: 5,
    },
    displayOrder: 0,
  },
  {
    name: "CUSTOM",
    description: "Plan personalizado con configuración a medida",
    features: {
      hasAfipBilling: true,
      hasPublicCatalog: true,
      hasClientLedger: true,
      hasMultiCashbox: true,
      hasSupplierFilter: true,
      hasBudget: true,
      hasNegativeStock: true,
      hasProductImages: true,
    },
    limits: {
      maxUsers: 999999,
      maxProducts: 999999,
      maxCashboxes: 999999,
      maxClients: 999999,
      dailySalesLimit: 999999,
      dailyProductsLimit: 999999,
      dailyClientsLimit: 999999,
      dailyRevenueLimit: 999999999,
      maxProductImages: 999999,
    },
    displayOrder: 99,
  },
];
