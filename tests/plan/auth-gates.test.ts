import { describe, it, expect, vi, beforeEach } from "vitest";
import { requireFeature, assertLimit } from "@/lib/auth-gates";

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({
  auth: mockAuth,
}));

const BASIC_PLAN = {
  plan: "BASIC",
  hasAfipBilling: false,
  hasPublicCatalog: false,
  hasClientLedger: false,
  hasMultiCashbox: false,
  hasSupplierFilter: false,
  hasBudget: false,
  maxUsers: 1,
  maxProducts: 100,
  maxCashboxes: 1,
  maxClients: 50,
  dailySalesLimit: 999999,
  dailyProductsLimit: 999999,
  dailyClientsLimit: 999999,
} as const;

const PRO_PLAN = {
  ...BASIC_PLAN,
  plan: "PRO",
  hasAfipBilling: true,
  hasPublicCatalog: true,
  hasClientLedger: true,
  hasMultiCashbox: true,
  hasSupplierFilter: true,
  hasBudget: true,
  maxUsers: 5,
  maxProducts: 1000,
  maxCashboxes: 3,
  maxClients: 500,
} as const;

const session = (features: Record<string, unknown> = PRO_PLAN) => ({
  user: {
    id: "user-1",
    businessId: "business-123",
    role: "ADMIN",
    business: { accountStatus: "ACTIVO", features },
  },
});

const bareboneSession = () => ({
  user: {
    id: "user-1",
    businessId: null,
    role: null,
    business: null,
  },
});

const FEATURE_NAMES = [
  "hasAfipBilling",
  "hasPublicCatalog",
  "hasClientLedger",
  "hasMultiCashbox",
  "hasSupplierFilter",
  "hasBudget",
] as const;

describe("requireFeature", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fails with UNAUTHENTICATED without a session", async () => {
    mockAuth.mockResolvedValue(null);
    const result = await requireFeature("hasAfipBilling");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHENTICATED");
  });

  it("fails with DELINQUENT for a delinquent business", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "user-1",
        businessId: "business-123",
        role: "ADMIN",
        business: { accountStatus: "MOROSO", features: {} },
      },
    } as never);
    const result = await requireFeature("hasAfipBilling");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("DELINQUENT");
  });

  it("fails with UNAUTHENTICATED without businessId", async () => {
    mockAuth.mockResolvedValue(bareboneSession() as never);
    const result = await requireFeature("hasAfipBilling");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHENTICATED");
  });

  it("fails with FORBIDDEN when the feature is disabled", async () => {
    mockAuth.mockResolvedValue(session(BASIC_PLAN) as never);
    const result = await requireFeature("hasAfipBilling");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("FORBIDDEN");
  });

  it("succeeds when the feature is enabled", async () => {
    mockAuth.mockResolvedValue(session() as never);
    const result = await requireFeature("hasAfipBilling");
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.businessId).toBe("business-123");
  });

  describe.each(FEATURE_NAMES)("feature flag: %s", (featureName) => {
    it("fails when disabled", async () => {
      mockAuth.mockResolvedValue(session(BASIC_PLAN) as never);
      const result = await requireFeature(featureName);
      expect(result.success).toBe(false);
      if (!result.success) expect(result.code).toBe("FORBIDDEN");
    });

    it("succeeds when enabled", async () => {
      mockAuth.mockResolvedValue(session() as never);
      const result = await requireFeature(featureName);
      expect(result.success).toBe(true);
    });
  });
});

describe("assertLimit", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fails with UNAUTHENTICATED without a session", async () => {
    mockAuth.mockResolvedValue(null);
    const result = await assertLimit("maxProducts", 1);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHENTICATED");
  });

  it("fails with DELINQUENT for a delinquent business", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "user-1",
        businessId: "business-123",
        role: "ADMIN",
        business: { accountStatus: "MOROSO", features: {} },
      },
    } as never);
    const result = await assertLimit("maxProducts", 1);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("DELINQUENT");
  });

  it("fails with UNAUTHENTICATED without businessId", async () => {
    mockAuth.mockResolvedValue(bareboneSession() as never);
    const result = await assertLimit("maxProducts", 999);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHENTICATED");
  });

  it("fails when the value equals the limit", async () => {
    mockAuth.mockResolvedValue(session(BASIC_PLAN) as never);
    const result = await assertLimit("maxProducts", 100);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("LIMIT_EXCEEDED");
      expect(result.error).toContain("maxProducts");
      expect(result.error).toContain("100");
    }
  });

  it("fails when the value exceeds the limit", async () => {
    mockAuth.mockResolvedValue(session(BASIC_PLAN) as never);
    const result = await assertLimit("maxProducts", 101);
    expect(result.success).toBe(false);
  });

  it("succeeds below the limit", async () => {
    mockAuth.mockResolvedValue(session(BASIC_PLAN) as never);
    const result = await assertLimit("maxProducts", 99);
    expect(result.success).toBe(true);
  });

  it("succeeds when the limit is null", async () => {
    mockAuth.mockResolvedValue(
      session({ ...BASIC_PLAN, maxProducts: null }) as never,
    );
    expect((await assertLimit("maxProducts", 999)).success).toBe(true);
  });

  it("succeeds when the limit is undefined", async () => {
    const plan: Record<string, unknown> = { ...BASIC_PLAN };
    delete plan.maxProducts;
    mockAuth.mockResolvedValue(session(plan) as never);
    expect((await assertLimit("maxProducts", 999)).success).toBe(true);
  });
});

const LIMIT_NAMES = [
  "maxProducts",
  "maxUsers",
  "maxClients",
  "maxCashboxes",
] as const;

describe.each(LIMIT_NAMES)("assertLimit resource: %s", (limitName) => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(session(BASIC_PLAN) as never);
  });

  it("fails at the limit", async () => {
    const limit = BASIC_PLAN[limitName];
    const result = await assertLimit(limitName, limit);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("LIMIT_EXCEEDED");
  });

  it("succeeds one below the limit", async () => {
    const limit = BASIC_PLAN[limitName];
    expect((await assertLimit(limitName, limit - 1)).success).toBe(true);
  });
});
