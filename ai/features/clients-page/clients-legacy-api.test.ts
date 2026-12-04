import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, apiFetchMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  apiFetchMock: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/api/client", () => ({ apiFetch: apiFetchMock }));
vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: ResponseInit) =>
      new Response(JSON.stringify(body), init),
  },
}));

const page = (data: unknown[]) => ({
  data,
  page: { next_cursor: null, has_more: false, limit: 100 },
});

describe("legacy client selection API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps the { clients } response and authenticates the business", async () => {
    authMock.mockResolvedValue({ user: { businessId: "business-a" } });
    apiFetchMock.mockResolvedValue(
      page([
        {
          id: "a",
          name: "Ana",
          cell_phone: null,
          address: null,
          cuit: null,
          iva_condition: null,
          email: null,
          balance: "0.00",
          date: "2026-12-01T00:00:00Z",
          last_update: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    const { GET } = await import("@/app/api/clients/route");
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.clients[0]).toMatchObject({ id: "a", name: "Ana" });
    expect(apiFetchMock).toHaveBeenCalledWith("/clients?limit=100");
  });

  it("returns 401 without querying for an unauthenticated or businessless session", async () => {
    authMock.mockResolvedValueOnce(null).mockResolvedValueOnce({ user: {} });
    const { GET } = await import("@/app/api/clients/route");
    expect((await GET()).status).toBe(401);
    expect((await GET()).status).toBe(401);
    expect(apiFetchMock).not.toHaveBeenCalled();
  });
});
