import type { BusinessStatus } from "@/types/domain";
import type { UserRole } from "@/lib/roles";
import { type DefaultSession } from "next-auth";

export type ExtendedUser = DefaultSession["user"] & {
  role: UserRole;
  businessId: string | null;
  cashboxId?: string | null;
  businessName: string | null;
  businessSlug: string | null;
  business: {
    name: string;
    slug: string;
    accountStatus: BusinessStatus;
    features: {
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
    };
  } | null;
};

declare module "next-auth" {
  interface Session {
    user: ExtendedUser;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    businessId?: string | null;
    businessName?: string | null;
    businessSlug?: string | null;
    business?: ExtendedUser["business"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: UserRole;
    businessId?: string | null;
    businessName?: string | null;
    businessSlug?: string | null;
    business?: ExtendedUser["business"];
  }
}
