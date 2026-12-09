"use server";

import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";
import type { BusinessUsage } from "@/types/usage";

export interface TrialInfo {
  isTrial: boolean;
  daysLeft: number;
  trialEndsAt: Date | null;
  dailyLimits: {
    sales: number;
    products: number;
    clients: number;
  } | null;
}

type ApiBusiness = {
  plan_name: string | null;
  trial_ends_at: string | null;
};

type ApiEntitlements = {
  plan: string;
  features: Record<string, unknown>;
  limits: Record<string, unknown>;
  source: string;
};

type ApiDailyUsage = {
  sales_count: number;
  products_created: number;
  clients_created: number;
  revenue_total: string;
};

export interface DailyUsage {
  salesCount: number;
  productsCreated: number;
  clientsCreated: number;
  revenueTotal: string;
}

const UNLIMITED_DAILY_LIMIT = 999999;

export async function getDailyUsageAction(): Promise<DailyUsage> {
  try {
    const usage = await apiFetch<ApiDailyUsage>("/businesses/me/daily-usage");
    return {
      salesCount: usage.sales_count,
      productsCreated: usage.products_created,
      clientsCreated: usage.clients_created,
      revenueTotal: usage.revenue_total,
    };
  } catch (error) {
    console.error("Error loading daily usage:", error);
    return {
      salesCount: 0,
      productsCreated: 0,
      clientsCreated: 0,
      revenueTotal: "0.00",
    };
  }
}

function dailyLimit(limits: Record<string, unknown>, key: string): number {
  const value = limits[key];
  return typeof value === "number" ? value : UNLIMITED_DAILY_LIMIT;
}

export async function getBusinessUsageAction(): Promise<BusinessUsage | null> {
  try {
    return await apiFetch<BusinessUsage>("/businesses/me/usage");
  } catch (error) {
    console.error("Error loading business usage:", error);
    return null;
  }
}

export async function getTrialInfo(): Promise<TrialInfo | null> {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return null;

  try {
    const entitlements = await apiFetch<ApiEntitlements>(
      "/businesses/me/entitlements",
    );
    if (entitlements.plan !== "DEMO") {
      return { isTrial: false, daysLeft: 0, trialEndsAt: null, dailyLimits: null };
    }

    const business = await apiFetch<ApiBusiness>("/businesses/me");
    if (!business.trial_ends_at) {
      return { isTrial: true, daysLeft: 0, trialEndsAt: null, dailyLimits: null };
    }

    const trialEndsAt = new Date(business.trial_ends_at);
    const diffMs = trialEndsAt.getTime() - Date.now();
    const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

    return {
      isTrial: true,
      daysLeft,
      trialEndsAt,
      dailyLimits: {
        sales: dailyLimit(entitlements.limits, "dailySalesLimit"),
        products: dailyLimit(entitlements.limits, "dailyProductsLimit"),
        clients: dailyLimit(entitlements.limits, "dailyClientsLimit"),
      },
    };
  } catch (e) {
    console.error("Error getting trial info:", e);
    return null;
  }
}
