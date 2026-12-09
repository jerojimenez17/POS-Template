import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FiscalHealthManager } from "@/components/Superadmin/fiscal-health-manager";
import type { FiscalHealthPage } from "@/actions/fiscal-health";

vi.mock("@/actions/fiscal-health", () => ({
  getFiscalHealthAction: vi.fn(),
  getBusinessFiscalHealthAction: vi.fn(),
  getBusinessFiscalIssuancesAction: vi.fn(),
  reconcileFiscalIssuanceAction: vi.fn(),
}));

const page: FiscalHealthPage = {
  items: [
    {
      business_id: "b-ok",
      business_name: "Negocio OK",
      slug: "negocio-ok",
      account_status: "ACTIVO",
      state: "OK",
      reason_code: "HEALTHY",
      reason: "Sin pendientes ni errores recientes.",
      arca_configured: true,
      pending_count: 0,
      last_issuance: null,
      last_error: null,
      last_success_at: "2026-12-09T12:00:00Z",
      checked_at: "2026-12-09T13:00:00Z",
    },
    {
      business_id: "b-critical",
      business_name: "Negocio Crítico",
      slug: "negocio-critico",
      account_status: "ACTIVO",
      state: "CRITICO",
      reason_code: "UNCERTAIN_ISSUANCE",
      reason: "Hay una emisión con resultado incierto.",
      arca_configured: true,
      pending_count: 1,
      last_issuance: {
        id: "i-1",
        business_id: "b-critical",
        kind: "INVOICE",
        resource_id: "o-1",
        status: "UNKNOWN",
        voucher_type: 6,
        point_of_sale: 1,
        number: 1,
        cae: null,
        cae_vencimiento: null,
        total: "100.00",
        error_code: "FISCAL_TIMEOUT",
        created_at: "2026-12-09T11:00:00Z",
        updated_at: "2026-12-09T11:01:00Z",
        identity_complete: true,
        reconcile_available: true,
      },
      last_error: {
        id: "i-1",
        business_id: "b-critical",
        kind: "INVOICE",
        resource_id: "o-1",
        status: "UNKNOWN",
        voucher_type: 6,
        point_of_sale: 1,
        number: 1,
        cae: null,
        cae_vencimiento: null,
        total: "100.00",
        error_code: "FISCAL_TIMEOUT",
        created_at: "2026-12-09T11:00:00Z",
        updated_at: "2026-12-09T11:01:00Z",
        identity_complete: true,
        reconcile_available: true,
      },
      last_success_at: null,
      checked_at: "2026-12-09T13:00:00Z",
    },
    {
      business_id: "b-empty",
      business_name: "Negocio Sin Datos",
      slug: "negocio-sin-datos",
      account_status: "ACTIVO",
      state: "SIN_DATOS",
      reason_code: "NO_ISSUANCES",
      reason: "Todavía no hay emisiones fiscales.",
      arca_configured: false,
      pending_count: 0,
      last_issuance: null,
      last_error: null,
      last_success_at: null,
      checked_at: "2026-12-09T13:00:00Z",
    },
  ],
  total: 3,
  page: 1,
  page_size: 25,
};

describe("FiscalHealthManager", () => {
  it("renders OK, critical and no-data states distinctly", () => {
    render(<FiscalHealthManager initialData={page} />);

    expect(screen.getByText("Negocio OK")).toBeInTheDocument();
    expect(screen.getByText("Negocio Crítico")).toBeInTheDocument();
    expect(screen.getByText("Negocio Sin Datos")).toBeInTheDocument();
    expect(screen.getAllByText("OK").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Crítico").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Sin datos").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("FISCAL_TIMEOUT")).toBeInTheDocument();
    expect(screen.getAllByText("Ver detalle")).toHaveLength(3);
  });

  it("renders an error banner and retry action", () => {
    render(<FiscalHealthManager initialData={page} initialError="No se pudo cargar" />);
    expect(screen.getByText("No se pudo cargar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reintentar/i })).toBeInTheDocument();
  });

  it("paginates the issuance detail without losing the selected business", async () => {
    const actions = await import("@/actions/fiscal-health");
    const critical = page.items[1];
    const issuance = critical.last_issuance!;
    vi.mocked(actions.getBusinessFiscalHealthAction).mockResolvedValue({
      success: true,
      data: critical,
    });
    vi.mocked(actions.getBusinessFiscalIssuancesAction)
      .mockResolvedValueOnce({
        success: true,
        data: { items: [issuance], total: 30, page: 1, page_size: 25 },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [{ ...issuance, id: "i-2", number: 2 }],
          total: 30,
          page: 2,
          page_size: 25,
        },
      });

    render(<FiscalHealthManager initialData={page} />);
    fireEvent.click(screen.getAllByText("Ver detalle")[1]);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/30 emisiones · página 1 de 2/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Siguiente" }));

    await waitFor(() =>
      expect(actions.getBusinessFiscalIssuancesAction).toHaveBeenLastCalledWith(
        "b-critical",
        { page: 2, pageSize: 25 },
      ),
    );
    expect(await within(dialog).findByText(/página 2 de 2/)).toBeInTheDocument();
  });
});
