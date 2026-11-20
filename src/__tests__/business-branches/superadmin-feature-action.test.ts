import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateBusinessFeaturesAction } from "@/actions/superadmin";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { Plan } from "@prisma/client";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/db", () => ({
  db: {
    $transaction: vi.fn(),
  },
}));

const payload = {
  businessId: "business-a",
  plan: Plan.PRO,
  hasAfipBilling: true,
  hasPublicCatalog: true,
  hasClientLedger: false,
  hasMultiCashbox: false,
  hasSupplierFilter: false,
  hasBudget: false,
  hasNegativeStock: true,
  maxUsers: 5,
  maxProducts: 1000,
  hasBranches: true,
} as Parameters<typeof updateBusinessFeaturesAction>[0] & { hasBranches: boolean };

describe("updateBusinessFeaturesAction branch flag authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["ADMIN", "USER", undefined])("rejects role %s without writing feature data", async (role) => {
    vi.mocked(auth).mockResolvedValue({ user: role ? { role } : undefined } as never);

    const result = await updateBusinessFeaturesAction(payload);

    expect(result.success).toBe(false);
    expect("error" in result ? result.error : "").toContain("No autorizado");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("persists hasBranches in both create and update paths for SUPER_ADMIN", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { role: "SUPER_ADMIN" } } as never);
    const tx = {
      business: { findUnique: vi.fn().mockResolvedValue({ id: "business-a" }) },
      businessFeatures: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await updateBusinessFeaturesAction(payload);

    expect(result.success).toBe(true);
    expect(tx.businessFeatures.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ hasBranches: true }),
        update: expect.objectContaining({ hasBranches: true }),
      }),
    );
  });
});
