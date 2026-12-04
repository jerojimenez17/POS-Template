import { describe, expect, it } from "vitest";
import { buildFiscalPrintTax } from "../fiscal";
import { normalizeAuthorizedFiscalSnapshot } from "@/services/afip/credit-note";

describe("buildFiscalPrintTax", () => {
  it("keeps IVA contained for a Factura B to Consumidor Final", () => {
    const tax = buildFiscalPrintTax({
      billType: "Factura B",
      clientIvaCondition: "Consumidor Final",
      total: 1210,
    });

    expect(tax.receiverLegend).toBe("A CONSUMIDOR FINAL");
    expect(tax.showIvaBreakdown).toBe(false);
    expect(tax.isConsumerFinal).toBe(true);
    expect(tax.net).toBe(1000);
    expect(tax.vat).toBe(210);
    expect(tax.ivaContained).toBe(210);
    expect(tax.legends.join(" ")).toContain("Ley 27.743");
  });

  it("discriminates IVA for a Factura A to Responsable Inscripto", () => {
    const tax = buildFiscalPrintTax({
      billType: "Factura A",
      clientIvaCondition: "Responsable Inscripto",
      total: 1210,
    });

    expect(tax.receiverLegend).toBe("A RESPONSABLE INSCRIPTO");
    expect(tax.showIvaBreakdown).toBe(true);
    expect(tax.ivaGroups).toEqual([{ rate: 21, base: 1000, amount: 210 }]);
    expect(tax.legends).toEqual([]);
  });

  it("adds the Ley 27.618 legend for Monotributista buyers", () => {
    const tax = buildFiscalPrintTax({
      billType: "Factura A",
      clientIvaCondition: "Monotributista",
      total: 1210,
    });

    expect(tax.isMonotributista).toBe(true);
    expect(tax.showIvaBreakdown).toBe(true);
    expect(tax.legends.join(" ")).toContain("Ley N° 27.618");
  });

  it("does not discriminate IVA for Factura C", () => {
    const tax = buildFiscalPrintTax({
      billType: "Factura C",
      clientIvaCondition: "Consumidor Final",
      total: 1210,
    });

    expect(tax.isInvoiceC).toBe(true);
    expect(tax.vat).toBe(0);
    expect(tax.ivaContained).toBe(0);
    expect(tax.ivaGroups).toEqual([]);
  });

  it("shows an exempt legend without IVA for exempt buyers", () => {
    const tax = buildFiscalPrintTax({
      billType: "Factura B",
      clientIvaCondition: "Exento",
      total: 1210,
    });

    expect(tax.receiverLegend).toBe("A EXENTO");
    expect(tax.isExempt).toBe(true);
    expect(tax.exempt).toBe(1210);
    expect(tax.vat).toBe(0);
    expect(tax.ivaContained).toBe(0);
  });
});


describe("authorized fiscal snapshot from the API", () => {
  it("accepts the normalized snapshot used for invoice reprints and credit notes", () => {
    const snapshot = {
      version: 1,
      source: "AUTHORIZED_VOUCHER",
      billType: "Factura B",
      afipVoucherType: 6,
      issuerIvaCondition: "MONOTRIBUTO",
      buyerIvaCondition: "Consumidor Final",
      currency: "ARS",
      total: 3960,
      net: 3272.73,
      vat: 687.27,
      nonTaxed: 0,
      exempt: 0,
      otherTaxes: 0,
      iva: [{ id: 5, base: 3272.73, amount: 687.27 }],
    };

    expect(normalizeAuthorizedFiscalSnapshot(snapshot, {
      billType: "Factura B",
      afipVoucherType: 6,
      total: 3960,
    })).toBeDefined();
  });
});
