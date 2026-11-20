import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSalesAction } from "@/actions/sales";
import { auth } from "@/auth";
import { db } from "@/lib/db";

vi.mock("@/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/db", () => ({
  db: {
    order: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    businessFeatures: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}));

describe("sales branch authorization and legacy visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(db.order.findMany).mockResolvedValue([] as never);
    vi.mocked(db.businessFeatures.findUnique).mockResolvedValue({ hasBranches: true } as never);
    vi.mocked(db.user.findUnique).mockResolvedValue({ branchId: "branch-a" } as never);
  });

  it("always constrains a USER query to the persisted assigned branch and tenant", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: {
        id: "seller-a",
        role: "USER",
        businessId: "business-a",
        branchId: "branch-a",
      },
    } as never);

    await getSalesAction();

    expect(db.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ businessId: "business-a", branchId: "branch-a" }),
      }),
    );
  });

  it("does not let a USER-provided branch selector widen their persisted scope", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "seller-a", role: "USER", businessId: "business-a", branchId: "branch-a" },
    } as never);
    const params = { filters: { branchId: "branch-b" } } as unknown as Parameters<typeof getSalesAction>[0];

    await getSalesAction(params);

    expect(db.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ businessId: "business-a", branchId: "branch-a" }),
      }),
    );
    expect(db.order.findMany).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ branchId: "branch-b" }) }),
    );
  });

  it("keeps branch-null legacy sales in the unfiltered ADMIN business summary", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-a", role: "ADMIN", businessId: "business-a" },
    } as never);

    await getSalesAction();

    const query = vi.mocked(db.order.findMany).mock.calls[0]?.[0];
    expect(query?.where).toEqual(expect.objectContaining({ businessId: "business-a" }));
    expect(query?.where).not.toHaveProperty("branchId");
  });

  it("restricts an ADMIN branch-filtered query to that tenant's selected branch", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-a", role: "ADMIN", businessId: "business-a" },
    } as never);
    const params = { filters: { branchId: "branch-a" } } as unknown as Parameters<typeof getSalesAction>[0];

    await getSalesAction(params);

    expect(db.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ businessId: "business-a", branchId: "branch-a" }),
      }),
    );
  });
});
