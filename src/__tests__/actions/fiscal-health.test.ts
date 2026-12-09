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

async function mocks() {
  const [{ auth }, { apiFetch }, cache] = await Promise.all([
    import("@/lib/auth"),
    import("@/lib/api/client"),
    import("next/cache"),
  ]);
  return {
    auth: auth as unknown as ReturnType<typeof vi.fn>,
    apiFetch: apiFetch as ReturnType<typeof vi.fn>,
    revalidateTag: cache.revalidateTag as ReturnType<typeof vi.fn>,
  };
}

const healthPage = {
  items: [],
  total: 0,
  page: 1,
  page_size: 25,
};

describe("fiscal health actions", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { auth, apiFetch } = await mocks();
    auth.mockResolvedValue(SUPER_ADMIN);
    apiFetch.mockReset();
  });

  it("rejects non-super-admins before touching the API", async () => {
    const { auth, apiFetch } = await mocks();
    auth.mockResolvedValue({ user: { role: "ADMIN" } });

    const { getFiscalHealthAction } = await import("@/actions/fiscal-health");
    const result = await getFiscalHealthAction();

    expect(result).toEqual({ success: false, error: "No autorizado", code: "FORBIDDEN" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("loads the paginated health overview with filters", async () => {
    const { apiFetch } = await mocks();
    apiFetch.mockResolvedValue(healthPage);

    const { getFiscalHealthAction } = await import("@/actions/fiscal-health");
    const result = await getFiscalHealthAction({
      search: "demo",
      state: "CRITICO",
      page: 2,
      pageSize: 10,
    });

    expect(apiFetch).toHaveBeenCalledWith(
      "/admin/fiscal/health?page=2&page_size=10&search=demo&state=CRITICO",
    );
    expect(result).toEqual({ success: true, data: healthPage });
  });

  it("loads business detail and paginated issuances", async () => {
    const { apiFetch } = await mocks();
    apiFetch
      .mockResolvedValueOnce({ business_id: "b1", state: "OK" })
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 25 });

    const {
      getBusinessFiscalHealthAction,
      getBusinessFiscalIssuancesAction,
    } = await import("@/actions/fiscal-health");

    await getBusinessFiscalHealthAction("b1");
    await getBusinessFiscalIssuancesAction("b1", { status: "UNKNOWN", page: 1 });

    expect(apiFetch).toHaveBeenNthCalledWith(1, "/admin/businesses/b1/fiscal-health");
    expect(apiFetch).toHaveBeenNthCalledWith(
      2,
      "/admin/businesses/b1/fiscal-issuances?page=1&page_size=25&status=UNKNOWN",
    );
  });

  it("reconciles an issuance for an explicit business", async () => {
    const { apiFetch, revalidateTag } = await mocks();
    apiFetch.mockResolvedValue({ id: "i1", status: "AUTHORIZED" });

    const { reconcileFiscalIssuanceAction } = await import("@/actions/fiscal-health");
    const result = await reconcileFiscalIssuanceAction("b1", "i1");

    expect(apiFetch).toHaveBeenCalledWith(
      "/fiscal/issuances/i1/reconcile?business_id=b1",
      { method: "POST" },
    );
    expect(result).toEqual({ success: true, data: { id: "i1", status: "AUTHORIZED" } });
    expect(revalidateTag).toHaveBeenCalled();
  });

  it("returns a safe error when the API fails", async () => {
    const { apiFetch } = await mocks();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    apiFetch.mockRejectedValue(new Error("AFIP no respondió"));

    const { reconcileFiscalIssuanceAction } = await import("@/actions/fiscal-health");
    const result = await reconcileFiscalIssuanceAction("b1", "i1");

    expect(result).toEqual({ success: false, error: "AFIP no respondió" });
    consoleSpy.mockRestore();
  });
});
