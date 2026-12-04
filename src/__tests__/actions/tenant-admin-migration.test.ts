import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
  ),
  ApiRequestError: class ApiRequestError extends Error {
    status: number;
    code: string;

    constructor(status = 500, code = "API_ERROR", message = "API error") {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

const SUPER_ADMIN_SESSION = {
  user: {
    id: "user-1",
    email: "root@example.com",
    role: "SUPER_ADMIN",
    businessId: "business-1",
  },
};

async function mockedApiFetch() {
  const { apiFetch } = await import("@/lib/api/client");
  return apiFetch as ReturnType<typeof vi.fn>;
}

async function mockedAuth() {
  const { auth } = await import("@/auth");
  return auth as unknown as ReturnType<typeof vi.fn>;
}

describe("plan.getTrialInfo (API migration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (await mockedApiFetch()).mockReset();
    (await mockedAuth()).mockResolvedValue({
      user: { businessId: "business-1", role: "ADMIN" },
    });
  });

  it("reads plan entitlements and the trial window from the API", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce({
        plan: "DEMO",
        features: {},
        limits: {
          dailySalesLimit: 10,
          dailyProductsLimit: 20,
          dailyClientsLimit: 30,
        },
        source: "plan",
      })
      .mockResolvedValueOnce({ trial_ends_at: "2026-12-03T12:00:00.000Z" });

    const { getTrialInfo } = await import("@/actions/plan");
    const info = await getTrialInfo();

    expect(apiFetch).toHaveBeenNthCalledWith(1, "/businesses/me/entitlements");
    expect(apiFetch).toHaveBeenNthCalledWith(2, "/businesses/me");
    expect(info).toEqual({
      isTrial: true,
      daysLeft: 2,
      trialEndsAt: new Date("2026-12-03T12:00:00.000Z"),
      dailyLimits: { sales: 10, products: 20, clients: 30 },
    });
    vi.useRealTimers();
  });

  it("skips the business read when the plan is not DEMO", async () => {
    const apiFetch = await mockedApiFetch();
    apiFetch.mockResolvedValueOnce({
      plan: "BASIC",
      features: {},
      limits: { dailySalesLimit: 5 },
      source: "plan",
    });

    const { getTrialInfo } = await import("@/actions/plan");
    const info = await getTrialInfo();

    expect(info).toEqual({
      isTrial: false,
      daysLeft: 0,
      trialEndsAt: null,
      dailyLimits: null,
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("falls back to unlimited daily limits when the API omits them", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce({
        plan: "DEMO",
        features: {},
        limits: {},
        source: "plan",
      })
      .mockResolvedValueOnce({ trial_ends_at: "2026-12-02T12:00:00.000Z" });

    const { getTrialInfo } = await import("@/actions/plan");
    const info = await getTrialInfo();

    expect(info?.dailyLimits).toEqual({
      sales: 999999,
      products: 999999,
      clients: 999999,
    });
    vi.useRealTimers();
  });

  it("returns no trial when the business has no trial_ends_at", async () => {
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce({
        plan: "DEMO",
        features: {},
        limits: {},
        source: "plan",
      })
      .mockResolvedValueOnce({ trial_ends_at: null });

    const { getTrialInfo } = await import("@/actions/plan");

    expect(await getTrialInfo()).toEqual({
      isTrial: true,
      daysLeft: 0,
      trialEndsAt: null,
      dailyLimits: null,
    });
  });

  it("does not call the API without a business session", async () => {
    (await mockedAuth()).mockResolvedValue({ user: { businessId: null } });
    const apiFetch = await mockedApiFetch();

    const { getTrialInfo } = await import("@/actions/plan");

    expect(await getTrialInfo()).toBeNull();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("returns null when the API fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const apiFetch = await mockedApiFetch();
    apiFetch.mockRejectedValue(new Error("boom"));

    const { getTrialInfo } = await import("@/actions/plan");

    expect(await getTrialInfo()).toBeNull();
    consoleSpy.mockRestore();
  });
});

describe("business.updateBusinessStatusAction (API migration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (await mockedApiFetch()).mockReset();
  });

  it("patches the admin status endpoint and revalidates the business tag", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    apiFetch.mockResolvedValue({ id: "business-9", account_status: "MOROSO" });
    const { revalidateTag } = await import("next/cache");
    const { CACHE_TAGS } = await import("@/lib/cache-tags");

    const { updateBusinessStatusAction } = await import("@/actions/business");
    const result = await updateBusinessStatusAction("business-9", "MOROSO");

    expect(apiFetch).toHaveBeenCalledWith(
      "/admin/businesses/business-9/status",
      { method: "PATCH", json: { status: "MOROSO" } },
    );
    expect(revalidateTag).toHaveBeenCalledWith(CACHE_TAGS.BUSINESS, "max");
    expect(result).toEqual({ success: true });
  });

  it("rejects non super-admin sessions before hitting the API", async () => {
    (await mockedAuth()).mockResolvedValue({
      user: { businessId: "business-1", role: "ADMIN" },
    });
    const apiFetch = await mockedApiFetch();

    const { updateBusinessStatusAction } = await import("@/actions/business");
    const result = await updateBusinessStatusAction("business-9", "MOROSO");

    expect(result).toEqual({ error: "No autorizado" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("maps API failures to the legacy error shape", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const apiFetch = await mockedApiFetch();
    apiFetch.mockRejectedValue(new Error("El negocio no existe."));

    const { updateBusinessStatusAction } = await import("@/actions/business");
    const result = await updateBusinessStatusAction("missing", "ACTIVO");

    expect(result).toEqual({ error: "El negocio no existe." });
    consoleSpy.mockRestore();
  });
});

describe("superadmin.getAllBusinesses (API migration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (await mockedApiFetch()).mockReset();
  });

  it("returns the admin business list for super-admins", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    const businesses = [
      {
        id: "business-1",
        name: "Demo",
        slug: "demo",
        timezone: "America/Argentina/Buenos_Aires",
        account_status: "ACTIVO",
        plan_name: "BASIC",
        last_payment_date: null,
        trial_ends_at: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-02T00:00:00Z",
      },
    ];
    apiFetch.mockResolvedValue(businesses);

    const { getAllBusinesses } = await import("@/actions/superadmin");

    expect(await getAllBusinesses()).toEqual({ success: businesses });
    expect(apiFetch).toHaveBeenCalledWith("/admin/businesses");
  });

  it("rejects non super-admin sessions", async () => {
    (await mockedAuth()).mockResolvedValue({ user: { role: "ADMIN" } });
    const apiFetch = await mockedApiFetch();

    const { getAllBusinesses } = await import("@/actions/superadmin");

    expect(await getAllBusinesses()).toEqual({ error: "No autorizado" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("keeps the legacy failure result when the API fails", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    (await mockedApiFetch()).mockRejectedValue(new Error("boom"));

    const { getAllBusinesses } = await import("@/actions/superadmin");

    expect(await getAllBusinesses()).toEqual({
      success: false,
      error: "Error al obtener negocios",
    });
    consoleSpy.mockRestore();
  });
});

describe("superadmin.promoteToAdmin (API migration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (await mockedApiFetch()).mockReset();
  });

  it("rejects non super-admin sessions before creating a business", async () => {
    (await mockedAuth()).mockResolvedValue({
      user: { businessId: "business-1", role: "ADMIN" },
    });
    const apiFetch = await mockedApiFetch();

    const { promoteToAdmin } = await import("@/actions/superadmin");
    const result = await promoteToAdmin("user-1", "Business", "business");

    expect(result).toEqual({ error: "No autorizado" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("creates the business for super-admins", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    apiFetch.mockResolvedValue({ id: "business-2" });

    const { promoteToAdmin } = await import("@/actions/superadmin");
    const result = await promoteToAdmin("user-1", "Business", "business");

    expect(apiFetch).toHaveBeenCalledWith("/admin/businesses", {
      method: "POST",
      json: { name: "Business", slug: "business", owner_user_id: "user-1" },
    });
    expect(result).toEqual({
      success: "User promoted and business created.",
    });
  });
});

describe("superadmin.updateBusinessPlanAction (API migration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (await mockedApiFetch()).mockReset();
  });

  it("resolves the plan name and preserves the trial window", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce([
        { id: "plan-basic", name: "BASIC" },
        { id: "plan-pro", name: "PRO" },
      ])
      .mockResolvedValueOnce({ trial_ends_at: "2027-01-01T00:00:00Z" })
      .mockResolvedValueOnce({ plan: "PRO" });

    const { updateBusinessPlanAction } = await import("@/actions/superadmin");
    const result = await updateBusinessPlanAction({
      businessId: "business-1",
      planDefinitionId: "plan-pro",
    });

    expect(apiFetch).toHaveBeenNthCalledWith(1, "/admin/plans");
    expect(apiFetch).toHaveBeenNthCalledWith(2, "/admin/businesses/business-1");
    expect(apiFetch).toHaveBeenNthCalledWith(
      3,
      "/admin/businesses/business-1/entitlements",
      {
        method: "PUT",
        json: { plan_name: "PRO", trial_ends_at: "2027-01-01T00:00:00Z" },
      },
    );
    expect(result).toEqual({ success: true });
  });

  it("sends feature and limit overrides explicitly", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce([{ id: "plan-pro", name: "PRO" }])
      .mockResolvedValueOnce({ trial_ends_at: null })
      .mockResolvedValueOnce({ plan: "PRO" });

    const { updateBusinessPlanAction } = await import("@/actions/superadmin");
    const result = await updateBusinessPlanAction({
      businessId: "business-1",
      planDefinitionId: "plan-pro",
      featureOverrides: { hasAfipBilling: true },
      limitOverrides: { maxUsers: 25 },
    });

    expect(apiFetch).toHaveBeenLastCalledWith(
      "/admin/businesses/business-1/entitlements",
      {
        method: "PUT",
        json: {
          plan_name: "PRO",
          trial_ends_at: null,
          feature_overrides: { hasAfipBilling: true },
          limit_overrides: { maxUsers: 25 },
        },
      },
    );
    expect(result).toEqual({ success: true });
  });

  it("sends a null trial window when the business has none", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce([{ id: "plan-basic", name: "BASIC" }])
      .mockResolvedValueOnce({ trial_ends_at: null })
      .mockResolvedValueOnce({ plan: "BASIC" });

    const { updateBusinessPlanAction } = await import("@/actions/superadmin");
    await updateBusinessPlanAction({
      businessId: "business-1",
      planDefinitionId: "plan-basic",
    });

    expect(apiFetch).toHaveBeenLastCalledWith(
      "/admin/businesses/business-1/entitlements",
      { method: "PUT", json: { plan_name: "BASIC", trial_ends_at: null } },
    );
  });

  it("fails without calling the entitlement endpoint when the plan is unknown", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const apiFetch = await mockedApiFetch();
    apiFetch.mockResolvedValueOnce([{ id: "plan-basic", name: "BASIC" }]);

    const { updateBusinessPlanAction } = await import("@/actions/superadmin");
    const result = await updateBusinessPlanAction({
      businessId: "business-1",
      planDefinitionId: "missing",
    });

    expect(result).toEqual({ success: false, error: "Plan no encontrado" });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("rejects non super-admin sessions", async () => {
    (await mockedAuth()).mockResolvedValue({ user: { role: "ADMIN" } });
    const apiFetch = await mockedApiFetch();

    const { updateBusinessPlanAction } = await import("@/actions/superadmin");
    const result = await updateBusinessPlanAction({
      businessId: "business-1",
      planDefinitionId: "plan-basic",
    });

    expect(result).toEqual({ success: false, error: "No autorizado" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("maps API failures to the legacy failure result", async () => {
    (await mockedAuth()).mockResolvedValue(SUPER_ADMIN_SESSION);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const apiFetch = await mockedApiFetch();
    apiFetch
      .mockResolvedValueOnce([{ id: "plan-basic", name: "BASIC" }])
      .mockRejectedValueOnce(new Error("El negocio no existe."));

    const { updateBusinessPlanAction } = await import("@/actions/superadmin");
    const result = await updateBusinessPlanAction({
      businessId: "missing",
      planDefinitionId: "plan-basic",
    });

    expect(result).toEqual({
      success: false,
      error: "El negocio no existe.",
    });
    consoleSpy.mockRestore();
  });
});
