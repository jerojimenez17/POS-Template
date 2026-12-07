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
      $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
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

  it("keeps branches enabled and reports open branch sessions when disabling", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { role: "SUPER_ADMIN" } } as never);
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
      business: { findUnique: vi.fn().mockResolvedValue({ id: "business-a" }) },
      businessFeatures: {
        findUnique: vi.fn().mockResolvedValue({ hasBranches: true }),
        upsert: vi.fn().mockResolvedValue({}),
      },
      cashboxSession: {
        findMany: vi.fn().mockResolvedValue([{
          id: "session-a",
          startTime: new Date("2026-06-15T12:00:00.000Z"),
          user: { name: "Ana", email: "ana@example.com" },
          branch: { name: "Centro" },
          cashbox: { name: "Caja 1", branch: { name: "Centro" } },
        }]),
      },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await updateBusinessFeaturesAction({ ...payload, hasBranches: false });

    expect(result.success).toBe(false);
    expect("error" in result ? result.error : "").toContain("Centro / Caja 1 (Ana");
    expect(tx.businessFeatures.upsert).not.toHaveBeenCalled();
  });

  it("allows disabling after all branch sessions are closed", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { role: "SUPER_ADMIN" } } as never);
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "business-a" }]),
      business: { findUnique: vi.fn().mockResolvedValue({ id: "business-a" }) },
      businessFeatures: {
        findUnique: vi.fn().mockResolvedValue({ hasBranches: true }),
        upsert: vi.fn().mockResolvedValue({}),
      },
      product: { count: vi.fn().mockResolvedValue(0) },
      cashboxSession: { findMany: vi.fn().mockResolvedValue([]) },
    };
    vi.mocked(db.$transaction).mockImplementation((async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx)) as unknown as typeof db.$transaction);

    const result = await updateBusinessFeaturesAction({ ...payload, hasBranches: false });

    expect(result.success).toBe(true);
    expect(tx.businessFeatures.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: expect.objectContaining({ hasBranches: false }) }),
    );
  });
});
