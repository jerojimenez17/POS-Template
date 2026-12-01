import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  apiFetch: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/api/client", () => ({ apiFetch: mocks.apiFetch }));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  useRouter: () => ({ refresh: vi.fn() }),
}));

import AccountLedgerDetailPage from "@/app/(protected)/account-ledger/[id]/page";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const order = {
  id: "order-123456",
  date: "2026-01-02T12:00:00.000Z",
  total: "100",
  discount_percentage: "0",
  discount_amount: "0",
  seller: null,
  payment_method: null,
  status: "pendiente",
  paid_status: "inpago",
  client_id: null,
  notes: null,
  client: null,
  items: [],
  payments: [],
};

function withPayments(
  overrides: Partial<typeof order> & {
    payments?: Array<Record<string, unknown>>;
  } = {},
) {
  return { ...order, ...overrides };
}

function renderPage(id: string, action = "") {
  return AccountLedgerDetailPage({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve(action ? { action } : {}),
  });
}

describe("account-ledger detail server page", () => {
  beforeEach(() => vi.clearAllMocks());

  it("starts order and business reads after tenant authorization, concurrently", async () => {
    const orderRead = deferred<typeof order | null>();
    const businessRead = deferred<{ pto_venta: number[] } | null>();
    mocks.auth.mockResolvedValue({ user: { businessId: "tenant-1" } });
    mocks.apiFetch.mockImplementation((path: string) =>
      path.startsWith("/unpaid-orders/")
        ? orderRead.promise
        : businessRead.promise,
    );

    const pagePromise = renderPage("order-1");
    for (let index = 0; index < 6; index += 1) await Promise.resolve();

    expect(mocks.apiFetch).toHaveBeenCalledWith("/unpaid-orders/order-1");
    expect(mocks.apiFetch).toHaveBeenCalledWith("/businesses/me");
    expect(mocks.auth.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.apiFetch.mock.invocationCallOrder[0],
    );

    orderRead.resolve(order);
    businessRead.resolve({ pto_venta: [3] });
    await expect(pagePromise).resolves.toBeTruthy();
  });

  it("keeps absent orders on the safe not-found presentation", async () => {
    mocks.auth.mockResolvedValue({ user: { businessId: "tenant-2" } });
    mocks.apiFetch.mockImplementation((path: string) =>
      path.startsWith("/unpaid-orders/")
        ? Promise.reject(new Error("not found"))
        : Promise.resolve({ pto_venta: [] }),
    );

    const page = await renderPage("foreign-order");
    render(page);
    expect(screen.getByText("Orden no encontrada")).toBeInTheDocument();
    expect(
      screen.queryByText(/Historial de Pagos|foreign-order/i),
    ).not.toBeInTheDocument();
  });

  it("normalizes order and prior movement before displaying the whole-peso balance", async () => {
    mocks.auth.mockResolvedValue({ user: { businessId: "tenant-1" } });
    mocks.apiFetch.mockImplementation((path: string) => {
      if (path.startsWith("/unpaid-orders/")) {
        return Promise.resolve(
          withPayments({
            total: "10.49",
            payments: [
              {
                movement_id: "cash-half-peso",
                payment_voucher_id: null,
                voucher_status: null,
                amount: "0.5",
                payment_method: "Efectivo",
                bill_type: null,
                failed_bill_type: null,
                date: "2026-01-03T12:00:00.000Z",
              },
            ],
          }),
        );
      }
      return Promise.resolve({ pto_venta: [3] });
    });

    const page = await renderPage("order-rounded-pesos", "payment");
    await act(async () => {
      render(page);
    });

    const amountInput = screen.getByRole("spinbutton") as HTMLInputElement;
    expect.soft(amountInput.value).toBe("9");
    expect.soft(amountInput).toHaveAttribute("max", "9");
    expect.soft(screen.queryByText(/Se registrará \$9(?:\D|$)/)).not.toBeNull();
    expect
      .soft(screen.getByText("Total Orden").parentElement?.textContent?.endsWith("$10"))
      .toBe(true);
    expect
      .soft(screen.getByText("Saldo Pendiente").parentElement?.textContent?.endsWith("$9"))
      .toBe(true);
    const paidSummaryLabel = screen
      .getAllByText("Pagado")
      .find((element) => element.tagName === "SPAN");
    expect.soft(paidSummaryLabel?.parentElement?.textContent?.endsWith("-$1")).toBe(true);
  });

  it("displays zero remaining when rounded payments cover the rounded total", async () => {
    mocks.auth.mockResolvedValue({ user: { businessId: "tenant-1" } });
    mocks.apiFetch.mockImplementation((path: string) => {
      if (path.startsWith("/unpaid-orders/")) {
        return Promise.resolve(
          withPayments({
            total: "10.5",
            paid_status: "pago",
            payments: [
              {
                movement_id: "cash-full-peso",
                payment_voucher_id: null,
                voucher_status: null,
                amount: "10.5",
                payment_method: "Efectivo",
                bill_type: null,
                failed_bill_type: null,
                date: "2026-01-03T12:00:00.000Z",
              },
            ],
          }),
        );
      }
      return Promise.resolve({ pto_venta: [3] });
    });

    const page = await renderPage("order-fully-paid-pesos");
    await act(async () => {
      render(page);
    });

    expect
      .soft(screen.getByText("Saldo Pendiente").parentElement?.textContent?.endsWith("$0"))
      .toBe(true);
    expect
      .soft(screen.getByText("Total Orden").parentElement?.textContent?.endsWith("$11"))
      .toBe(true);
    const paidSummaryLabel = screen
      .getAllByText("Pagado")
      .find((element) => element.tagName === "SPAN");
    expect.soft(paidSummaryLabel?.parentElement?.textContent?.endsWith("-$11")).toBe(true);
  });
});
