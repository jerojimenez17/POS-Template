import type { ReactNode } from "react";
import type { Session } from "next-auth";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FiltersContext } from "@/context/FiltersContext/FiltersContext";
import type FiltersState from "@/models/FiltersState";
import type BillState from "@/models/BillState";
import SalesTable from "@/components/Billing/SalesTable";

const { getSalesMock } = vi.hoisted(() => ({
  getSalesMock: vi.fn(),
}));

vi.mock("@/actions/sales/get-sales", () => ({ getSalesAction: getSalesMock }));
vi.mock("@/lib/pusher-client", () => ({
  pusherClient: {
    subscribe: vi.fn(() => ({ bind: vi.fn(), unbind: vi.fn() })),
  },
}));
vi.mock("@/components/Billing/SaleAccordion", () => ({
  default: ({ sale }: { sale: BillState }) => (
    <article data-testid="sale-row">{sale.id}</article>
  ),
}));
vi.mock("@/components/Billing/PrintableTable", () => ({ default: () => null }));
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
  }: {
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <select
      value={value}
      onChange={(event) => onValueChange(event.currentTarget.value)}
    >
      {[10, 20, 50, 100].map((pageSize) => (
        <option key={pageSize} value={pageSize}>
          {pageSize}
        </option>
      ))}
    </select>
  ),
  SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children: ReactNode }) => (
    <button type="button">{children}</button>
  ),
  SelectValue: () => <span>10</span>,
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock("lucide-react", () => ({
  ChevronLeft: () => null,
  ChevronRight: () => null,
  ChevronDown: () => null,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function saleRow(id: string, amount: number): BillState {
  return {
    id,
    products: [],
    total: amount,
    totalWithDiscount: amount,
    seller: "Vendedor",
    discount: 0,
    date: new Date("2026-04-20T12:00:00.000Z"),
    typeDocument: "",
    documentNumber: 0,
    IVACondition: "Consumidor Final",
    twoMethods: false,
    paidMethod: "Efectivo",
  };
}

function makeFilters(activeInvoice = false): FiltersState {
  const field = { active: false, filter: "" };
  return {
    FacturaC: { ...field, active: activeInvoice },
    Remito: { ...field },
    Debito: { ...field },
    UnPago: { ...field },
    Ahora3: { ...field },
    Ahora6: { ...field },
    Transferencia: { ...field },
    CuentaDNI: { ...field },
    Efectivo: { ...field },
    Seller: { ...field },
    startDate: { active: false, date: new Date("2026-01-01T00:00:00.000Z") },
    endDate: { active: false, date: new Date("2026-12-31T00:00:00.000Z") },
  };
}

const session = { user: { businessId: "business-1" } } as Session;

function renderTable(
  filtersState: FiltersState,
  sales: BillState[] = [],
  nextCursor: string | null = null,
) {
  return render(
    <FiltersContext.Provider value={{ filtersState, seller: vi.fn() } as never}>
      <SalesTable sales={sales} nextCursor={nextCursor} session={session} />
    </FiltersContext.Provider>,
  );
}

describe("SalesTable search results presentation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("introduces results with a section heading and readable result column labels", () => {
    getSalesMock.mockReturnValue(
      new Promise<{ sales: BillState[]; nextCursor: string | null }>(() => {}),
    );
    renderTable(makeFilters());

    expect(
      screen.getByRole("heading", { name: /resultados/i }),
    ).toBeInTheDocument();
    for (const label of [
      "Fecha",
      "Comprobante",
      "Medio Pago",
      "Vendedor",
      "Total",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("renders populated results with semantic ledger headers and an actions column", () => {
    getSalesMock.mockReturnValue(
      new Promise<{ sales: BillState[]; nextCursor: string | null }>(() => {}),
    );
    renderTable(makeFilters(), [saleRow("ledger-sale", 24_900)]);

    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();

    for (const heading of ["Venta", "Medio de pago", "Vendedor", "Importe", "Acciones"]) {
      expect(
        screen.getByRole("columnheader", { name: heading }),
      ).toHaveAttribute("scope", "col");
    }
  });

  it("retains the loaded-sales sum and es-AR currency formatting", () => {
    getSalesMock.mockReturnValue(
      new Promise<{ sales: BillState[]; nextCursor: string | null }>(() => {}),
    );
    renderTable(makeFilters(), [
      saleRow("first-total-sale", 1234.5),
      saleRow("second-total-sale", 22.25),
    ]);

    const formattedTotal = (1256.75).toLocaleString("es-AR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    expect(screen.getByText((_content, element) =>
      element?.tagName === "P"
      && element.textContent?.replace(/\s/g, "").includes(formattedTotal.replace(/\s/g, "")) === true,
    )).toBeInTheDocument();
  });

  it("communicates initial loading before showing the empty state", async () => {
    const initialRequest = deferred<{
      sales: BillState[];
      nextCursor: string | null;
    }>();
    getSalesMock.mockReturnValue(initialRequest.promise);
    renderTable(makeFilters());

    expect(screen.getByText(/cargando/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/no se encontraron ventas/i),
    ).not.toBeInTheDocument();

    await act(async () => {
      initialRequest.resolve({ sales: [], nextCursor: null });
      await initialRequest.promise;
    });

    expect(
      await screen.findByText(/no se encontraron ventas/i),
    ).toBeInTheDocument();
  });

  it("shows refresh feedback without suppressing already displayed rows", async () => {
    const refreshRequest = deferred<{
      sales: BillState[];
      nextCursor: string | null;
    }>();
    getSalesMock.mockReturnValue(refreshRequest.promise);
    const view = renderTable(makeFilters(), [saleRow("current-sale", 12)]);

    view.rerender(
      <FiltersContext.Provider
        value={{ filtersState: makeFilters(true), seller: vi.fn() } as never}
      >
        <SalesTable
          sales={[saleRow("current-sale", 12)]}
          nextCursor={null}
          session={session}
        />
      </FiltersContext.Provider>,
    );

    await waitFor(() => expect(getSalesMock).toHaveBeenCalledOnce());
    expect(screen.getByText(/cargando/i)).toBeInTheDocument();
    expect(screen.getByText("current-sale")).toBeInTheDocument();

    await act(async () => {
      refreshRequest.resolve({
        sales: [saleRow("refreshed-sale", 20)],
        nextCursor: null,
      });
      await refreshRequest.promise;
    });
    expect(screen.getByText("refreshed-sale")).toBeInTheDocument();
  });

  it("preserves the load-more cursor contract", async () => {
    getSalesMock.mockResolvedValue({
      sales: [saleRow("next-page-sale", 8)],
      nextCursor: null,
    });
    renderTable(makeFilters(), [saleRow("first-page-sale", 10)], "next-cursor");

    fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    await waitFor(() =>
      expect(getSalesMock).toHaveBeenCalledWith({
        cursor: "next-cursor",
        filters: { documentTypes: [], paymentMethods: [] },
      }),
    );
    expect(await screen.findByText("next-page-sale")).toBeInTheDocument();
  });

  it("shows load-more progress and prevents duplicate requests until the page arrives", async () => {
    const loadMoreRequest = deferred<{
      sales: BillState[];
      nextCursor: string | null;
    }>();
    getSalesMock.mockReturnValue(loadMoreRequest.promise);
    renderTable(makeFilters(), [saleRow("first-page-sale", 10)], "next-cursor");

    const loadMoreButton = screen.getByRole("button", { name: "Cargar más" });
    fireEvent.click(loadMoreButton);

    expect(screen.getByRole("button", { name: /cargando/i })).toBeDisabled();
    expect(getSalesMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      loadMoreRequest.resolve({
        sales: [saleRow("next-page-sale", 8)],
        nextCursor: null,
      });
      await loadMoreRequest.promise;
    });
    expect(await screen.findByText("next-page-sale")).toBeInTheDocument();
  });

  it("keeps page navigation and the visible page summary in sync", async () => {
    const sales = Array.from({ length: 11 }, (_, index) =>
      saleRow(`sale-${index + 1}`, index + 1),
    );
    renderTable(makeFilters(), sales);

    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button");
    fireEvent.click(buttons[buttons.length - 1]);

    await waitFor(() =>
      expect(screen.getByText("Página 2 de 2")).toBeInTheDocument(),
    );
    expect(screen.getByText("sale-11")).toBeInTheDocument();
  });

  it("preserves the supported page-size options and recalculates page count", () => {
    const sales = Array.from({ length: 11 }, (_, index) =>
      saleRow(`sale-${index + 1}`, index + 1),
    );
    renderTable(makeFilters(), sales);

    expect(screen.getByText(/filas por página/i)).toBeInTheDocument();
    const pageSize = screen.getByRole("combobox");
    expect(
      Array.from((pageSize as HTMLSelectElement).options).map((option) => option.value),
    ).toEqual(["10", "20", "50", "100"]);
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();

    fireEvent.change(pageSize, { target: { value: "20" } });

    expect(screen.getByText("Página 1 de 1")).toBeInTheDocument();
  });
});
