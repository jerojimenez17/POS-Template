import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/clients/route";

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

describe("GET /api/clients compatibility contract", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 and does not query without an authenticated business", async () => {
    authMock.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "No autorizado" });
    expect(apiFetchMock).not.toHaveBeenCalled();
  });

  it("returns the legacy { clients } shape from the API", async () => {
    authMock.mockResolvedValue({ user: { businessId: "business-a" } });
    apiFetchMock.mockResolvedValue({
      data: [
        {
          id: "a",
          name: "Ana",
          cell_phone: "123",
          address: null,
          cuit: null,
          iva_condition: null,
          email: null,
          balance: "10.00",
          date: "2026-12-01T00:00:00Z",
          last_update: "2026-12-01T00:00:00Z",
        },
      ],
      page: { next_cursor: null, has_more: false, limit: 100 },
    });
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.clients).toHaveLength(1);
    expect(body.clients[0]).toMatchObject({
      id: "a",
      name: "Ana",
      cellPhone: "123",
      balance: 10,
    });
    expect(apiFetchMock).toHaveBeenCalledWith("/clients?limit=100");
  });
});
