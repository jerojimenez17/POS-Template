import { beforeEach, describe, expect, it, vi } from "vitest";

const user = {
  id: "user-1",
  name: "Owner",
  email: "owner@example.com",
  role: "ADMIN",
  status: "ACTIVE",
  business_id: "business-1",
  email_verified: null,
  image: null,
};

const business = {
  id: "business-1",
  name: "Demo",
  slug: "demo",
  account_status: "ACTIVO",
  plan_name: "PRO",
  trial_ends_at: null,
};

const entitlements = {
  plan: "PRO",
  features: { hasAfipBilling: true },
  limits: { maxProducts: 1000 },
  source: "plan",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("API-backed NextAuth identity", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv("POS_API_INTERNAL_KEY", "test-key");
    vi.stubEnv("POS_API_URL", "http://api.test/api/v1");
    vi.stubGlobal("fetch", vi.fn());
  });

  it("validates credentials through the API login endpoint", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      json({ access_token: "token", expires_in: 900, user, business, entitlements }),
    );
    const { loginWithApi, flattenEntitlements } = await import(
      "@/lib/api/auth-server"
    );

    const identity = await loginWithApi("owner@example.com", "secret");
    expect(identity.user.id).toBe("user-1");
    expect(flattenEntitlements(identity.entitlements)).toMatchObject({
      plan: "PRO",
      hasAfipBilling: true,
      maxProducts: 1000,
    });
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/api/v1/auth/login",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("resolves OAuth identities through the internal bridge", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(json({ access_token: "bridge-token" }))
      .mockResolvedValueOnce(json({ user, business, entitlements }));
    const { identityByEmail } = await import("@/lib/api/auth-server");

    const identity = await identityByEmail("owner@example.com");
    expect(identity.business.slug).toBe("demo");
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      "http://api.test/api/v1/auth/bridge",
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Internal-Key": "test-key" }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      "http://api.test/api/v1/auth/me",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer bridge-token",
        }),
      }),
    );
  });

  it("rejects invalid credentials", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(json({ message: "bad" }, 401));
    const { loginWithApi } = await import("@/lib/api/auth-server");
    await expect(loginWithApi("owner@example.com", "bad")).rejects.toThrow("bad");
  });
});
