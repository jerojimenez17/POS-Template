import type { ReactNode } from "react";
import type { Session } from "next-auth";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type BillState from "@/models/BillState";
import SaleAccordion from "@/components/Billing/SaleAccordion";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    title?: string;
    className?: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/Billing/BillingModal", () => ({
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">Facturación</div> : null,
}));

vi.mock("@/components/Billing/PrintOptionsPopover", () => ({
  default: () => <button type="button" aria-label="Imprimir venta">Imprimir</button>,
}));

function makeSale(): BillState {
  return {
    id: "sale-42",
    products: [],
    total: 24900,
    totalWithDiscount: 24900,
    seller: "Martina@example.com",
    discount: 0,
    date: new Date("2026-12-07T12:00:00.000Z"),
    typeDocument: "",
    documentNumber: 0,
    IVACondition: "Consumidor Final",
    twoMethods: false,
    paidMethod: "Efectivo",
  };
}

let originalShowModal: PropertyDescriptor | undefined;
let originalClose: PropertyDescriptor | undefined;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ADMIN_EMAIL", "admin@example.com");
  originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    }),
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    }),
  });
});

afterEach(() => {
  cleanup();
  if (originalShowModal) {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShowModal);
  } else {
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
  }
  if (originalClose) {
    Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
  } else {
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
  }
  vi.unstubAllEnvs();
});

describe("SaleAccordion responsive transaction presentation", () => {
  it("shows visibly labeled payment and seller values in each transaction", () => {
    render(
      <SaleAccordion
        sale={makeSale()}
        session={{ user: { email: "admin@example.com" } } as Session}
      />,
    );

    const paymentLabel = screen.getByText(/^Medio de pago:?$/i);
    const sellerLabel = screen.getByText(/^Vendedor:?$/i);

    expect(paymentLabel.parentElement).toHaveTextContent("Efectivo");
    expect(sellerLabel.parentElement).toHaveTextContent("Martina");
    expect(screen.getByRole("button", { name: "Facturar" })).toBeInTheDocument();
    expect(screen.getByText(/07\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText((_content, element) =>
      element?.textContent?.replace(/\s/g, "") === "$24.900,00",
    )).toBeInTheDocument();
  });

  it("keeps the sale detail destination and billing affordance available", () => {
    render(
      <SaleAccordion
        sale={makeSale()}
        session={{ user: { email: "admin@example.com" } } as Session}
      />,
    );

    expect(screen.getByRole("link", { name: /ver detalle/i })).toHaveAttribute(
      "href",
      "/sales/sale-42",
    );
    fireEvent.click(screen.getByRole("button", { name: "Facturar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Facturación");
  });

  it("opens a descriptively named delete confirmation with Cancel as the safe initial action", () => {
    render(
      <SaleAccordion
        sale={makeSale()}
        session={{ user: { email: "admin@example.com" } } as Session}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /borrar venta del/i }));

    const confirmation = screen.getByRole("dialog", {
      name: "Confirmar eliminación de venta",
    });
    expect(confirmation.tagName).toBe("DIALOG");
    expect(confirmation).toHaveAttribute("open");
    expect(confirmation).not.toHaveAttribute("aria-modal");
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);

    const cancelButton = within(confirmation).getByRole("button", { name: "Cancelar" });
    expect(
      cancelButton.hasAttribute("autofocus") || document.activeElement === cancelButton,
    ).toBe(true);
  });
});
