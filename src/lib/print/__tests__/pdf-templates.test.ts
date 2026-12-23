import { describe, expect, it } from "vitest";
import { buildPDFHTML } from "../pdf-templates";

const createReceipt = (productCount: number) => ({
  businessName: "Comercio de prueba",
  date: new Date("2026-01-15T12:00:00"),
  billType: "A",
  seller: "Vendedor",
  paidMethod: "Efectivo",
  client: "Cliente",
  products: Array.from({ length: productCount }, (_, index) => ({
    description: `Producto ${index + 1}`,
    amount: 1,
    unitPrice: 100,
    subtotal: 100,
  })),
  subtotal: productCount * 100,
  total: productCount * 100,
  cae: {
    cae: "1234567890123",
    vencimiento: "31/12/2026",
  },
});

const parsePages = (html: string) => {
  const document = new DOMParser().parseFromString(html, "text/html");
  return Array.from(document.querySelectorAll<HTMLElement>(".pdf-page"));
};

describe("buildPDFHTML pagination", () => {
  it("keeps a short authorized invoice, totals, and CAE together on one page", () => {
    const pages = parsePages(buildPDFHTML(createReceipt(1)));

    expect(pages).toHaveLength(1);
    expect(pages[0].querySelectorAll("tbody tr")).toHaveLength(1);
    expect(pages[0].querySelector(".totals-section")).not.toBeNull();
    expect(pages[0].querySelector(".cae-banner")).not.toBeNull();
  });

  it("keeps totals and CAE on the final product page for longer invoices", () => {
    const pages = parsePages(buildPDFHTML(createReceipt(18)));

    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0].querySelector(".totals-section")).toBeNull();
    expect(pages.at(-1)?.querySelector("tbody tr")).not.toBeNull();
    expect(pages.at(-1)?.querySelector(".totals-section")).not.toBeNull();
    expect(pages.at(-1)?.querySelector(".cae-banner")).not.toBeNull();
  });
});
