import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

async function mocks() {
  const [{ auth }, { redirect }] = await Promise.all([
    import("@/lib/auth"),
    import("next/navigation"),
  ]);
  return {
    auth: auth as unknown as ReturnType<typeof vi.fn>,
    redirect: redirect as unknown as ReturnType<typeof vi.fn>,
  };
}

describe("requireSuperAdminPage", () => {
  beforeEach(async () => {
    const { auth, redirect } = await mocks();
    auth.mockReset();
    redirect.mockReset();
  });

  it("redirects unauthenticated visitors to login", async () => {
    const { auth, redirect } = await mocks();
    auth.mockResolvedValue(null);

    const { requireSuperAdminPage } = await import("@/lib/superadmin");
    await requireSuperAdminPage();

    expect(redirect).toHaveBeenCalledWith("/auth/login");
  });

  it("redirects authenticated non-super-admins away from the administration area", async () => {
    const { auth, redirect } = await mocks();
    auth.mockResolvedValue({ user: { role: "ADMIN" } });

    const { requireSuperAdminPage } = await import("@/lib/superadmin");
    await requireSuperAdminPage();

    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("allows super-admins through", async () => {
    const { auth, redirect } = await mocks();
    auth.mockResolvedValue({ user: { role: "SUPER_ADMIN" } });

    const { requireSuperAdminPage } = await import("@/lib/superadmin");
    const session = await requireSuperAdminPage();

    expect(session).toEqual({ user: { role: "SUPER_ADMIN" } });
    expect(redirect).not.toHaveBeenCalled();
  });
});
