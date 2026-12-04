import { beforeEach, describe, expect, it, vi } from "vitest";
import { getEffectivePlan } from "@/lib/plan-resolver";

const { apiFetchMock } = vi.hoisted(() => ({ apiFetchMock: vi.fn() }));

vi.mock("@/lib/api/client", () => ({
  apiFetch: apiFetchMock,
}));

describe("plan resolver API contract", () => {
  beforeEach(() => vi.clearAllMocks());

  it("flattens API features and limits", async () => {
    apiFetchMock.mockResolvedValue({
      plan: "PRO",
      source: "plan",
      features: { hasAfipBilling: true, hasClientLedger: true },
      limits: { maxUsers: 5, maxProducts: 1000 },
    });

    const plan = await getEffectivePlan("business-1");

    expect(apiFetchMock).toHaveBeenCalledWith("/businesses/me/entitlements");
    expect(plan.plan).toBe("PRO");
    expect(plan.hasAfipBilling).toBe(true);
    expect(plan.maxUsers).toBe(5);
  });

  it("falls back to BASIC when the API fails", async () => {
    apiFetchMock.mockRejectedValue(new Error("offline"));

    const plan = await getEffectivePlan("business-1");

    expect(plan.plan).toBe("BASIC");
    expect(plan.maxProducts).toBe(100);
    expect(plan.hasAfipBilling).toBe(false);
  });
});
