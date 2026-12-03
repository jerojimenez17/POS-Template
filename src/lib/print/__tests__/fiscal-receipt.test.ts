import { describe, expect, it } from "vitest";
import { generateThermalReceipt, type ThermalReceiptData } from "../BrowserPrint";
import { buildPDFHTML } from "../pdf-templates";

const baseReceipt: ThermalReceiptData = {
  businessName: "Mi Comercio",
  date: new Date("2026-12-02T12:00:00.000Z"),
  documentType: "DNI",
  billType: "Factura B",
  paidMethod: "Efectivo",
  seller: "Javier Gonzalez",
  client: "Consumidor Final",
  clientIvaCondition: "Consumidor Final",
  clientDocumentNumber: "30111222",
  products: [{ description: "Producto", amount: 1, unitPrice: 1210, subtotal: 1210 }],
  subtotal: 1210,
  total: 1210,
  pointOfSale: 1,
  invoiceNumber: 7,
  cae: { cae: "12345678901234", vencimiento: "20261212" },
};

describe("fiscal receipt printing", () => {
  it("prints the consumer-final legend and contained IVA in the thermal ticket", () => {
    const ticket = generateThermalReceipt(baseReceipt);

    expect(ticket).toContain("$1.210,00 x 1");
    expect(ticket).not.toContain("x1 x $");
    expect(ticket).toContain("A CONSUMIDOR FINAL");
    expect(ticket).toContain("IVA Contenido:");
    expect(ticket).toContain("Ley 27.743");
    expect(ticket).not.toContain("TOT. NETO SIN IVA");
  });

  it("discriminates IVA for a Responsable Inscripto in the thermal ticket", () => {
    const ticket = generateThermalReceipt({
      ...baseReceipt,
      billType: "Factura A",
      clientIvaCondition: "Responsable Inscripto",
      clientDocumentNumber: "20111111112",
      documentType: "CUIT",
    });

    expect(ticket).toContain("TIQUE FACTURA A");
    expect(ticket).toContain("A RESPONSABLE INSCRIPTO");
    expect(ticket).toContain("Nro. 001-00000007");
    expect(ticket).toMatch(/Vto:\s+12\/12\/2026/);
    expect(ticket).toContain("TOT. NETO SIN IVA:");
    expect(ticket).toContain("IVA 21%:");
    expect(ticket).not.toContain("IVA Contenido:");
  });

  it("prints the Monotributista legal legend in the PDF", () => {
    const html = buildPDFHTML({
      ...baseReceipt,
      billType: "Factura A",
      clientIvaCondition: "Monotributista",
      documentType: "CUIT",
      clientDocumentNumber: "20111111112",
    });

    expect(html).toContain("TIQUE FACTURA A");
    expect(html).toContain("A MONOTRIBUTISTA");
    expect(html).toContain("Ley N° 27.618");
    expect(html).toContain("TOT. NETO SIN IVA");
  });

  it("prints contained IVA and the transparency legend in the PDF", () => {
    const html = buildPDFHTML(baseReceipt);

    expect(html).toContain("A CONSUMIDOR FINAL");
    expect(html).toContain("Javier Gonzalez");
    expect(html).toContain("P.V. Nro.: 001");
    expect(html).toContain("Nro. T. 00000007");
    expect(html).toContain("Vencimiento:</strong> 12/12/2026");
    expect(html).toContain("IVA Contenido");
    expect(html).toContain("Ley 27.743");
    expect(html).not.toContain("TOT. NETO SIN IVA");
  });
});
