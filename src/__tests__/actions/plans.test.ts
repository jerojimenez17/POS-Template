import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
  ),
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

const SUPER_ADMIN = { user: { role: "SUPER_ADMIN" } };

const input = {
  name: "PRO_TEST",
  description: "Test",
  features: {
    hasAfipBilling: true,
    hasPublicCatalog: true,
    hasClientLedger: true,
    hasMultiCashbox: true,
    hasSupplierFilter: true,
    hasBudget: true,
    hasNegativeStock: true,
  },
  limits: {
    maxUsers: 5,
    maxProducts: 500,
    maxCashboxes: 2,
    maxClients: 100,
    dailySalesLimit: 999999,
    dailyProductsLimit: 999999,
    dailyClientsLimit: 999999,
  },
  is_active: true,
  is_default: false,
  display_order: 5,
};

async function mocks() {
  const [{ auth }, { apiFetch }] = await Promise.all([
    import("@/lib/auth"),
    import("@/lib/api/client"),
  ]);
  return {
    auth: auth as unknown as ReturnType<typeof vi.fn>,
    apiFetch: apiFetch as ReturnType<typeof vi.fn>,
  };
}

describe("superadmin plan actions", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { auth, apiFetch } = await mocks();
    auth.mockResolvedValue(SUPER_ADMIN);
    apiFetch.mockReset();
  });

  it("rejects non-super-admins before touching the API", async () => {
    const { auth, apiFetch } = await mocks();
    auth.mockResolvedValue({ user: { role: "ADMIN" } });

    const { createPlanAction } = await import("@/actions/plans");
    const result = await createPlanAction(input);

    expect(result).toEqual({ error: "No autorizado" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("creates a plan through the admin endpoint", async () => {
    const { apiFetch } = await mocks();
    apiFetch.mockResolvedValue({ id: "plan-1", ...input });

    const { createPlanAction } = await import("@/actions/plans");
    const result = await createPlanAction(input);

    expect(apiFetch).toHaveBeenCalledWith("/admin/plans", {
      method: "POST",
      json: input,
    });
    expect(result).toMatchObject({ success: "Plan creado correctamente" });
  });

  it("updates a plan through PATCH", async () => {
    const { apiFetch } = await mocks();
    apiFetch.mockResolvedValue({ id: "plan-1", ...input });

    const { updatePlanAction } = await import("@/actions/plans");
    const result = await updatePlanAction("plan-1", input);

    expect(apiFetch).toHaveBeenCalledWith("/admin/plans/plan-1", {
      method: "PATCH",
      json: input,
    });
    expect(result).toMatchObject({ success: "Plan actualizado correctamente" });
  });

  it("deactivates instead of deleting", async () => {
    const { apiFetch } = await mocks();
    apiFetch.mockResolvedValue(undefined);

    const { deactivatePlanAction } = await import("@/actions/plans");
    const result = await deactivatePlanAction("plan-1");

    expect(apiFetch).toHaveBeenCalledWith("/admin/plans/plan-1", {
      method: "PATCH",
      json: { is_active: false },
    });
    expect(result).toMatchObject({ success: "Plan desactivado. No se borró ningún dato." });
  });
});
