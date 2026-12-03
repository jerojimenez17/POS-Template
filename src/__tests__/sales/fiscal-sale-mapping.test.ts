import { describe, expect, it } from "vitest";
import { mapApiSaleToBillState } from "@/lib/sales/map-api-sale";

const authorizedSnapshot = {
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

function sale() {
  return {
    id: "01a2387d-6d1a-70f2-baa2-a8a1279940a9",
    date: "2026-12-02T21:03:31.768Z",
    total: "3960.00",
    status: "confirmado",
    paid_status: "pago",
    notes: null,
    payment_method: "Efectivo",
    payment_method2: null,
    total_method2: null,
    discount_percentage: "0.0",
    discount_amount: "0.00",
    seller: "admin@minegocio.com.ar",
    seller_name: "Javier Gonzalez",
    client_id: null,
    client_name: null,
    client_iva_condition: null,
    client_document_type: null,
    client_document_number: null,
    cashbox_session_id: null,
    bill_type: "Factura B",
    afip_voucher_type: 6,
    invoice_number: 2,
    invoice_point_of_sale: 1,
    invoice_issued_at: "2026-12-02T21:03:31.768Z",
    cae: {
      CAE: "86481135548238",
      CAEFchVto: "20261212",
      qrData: "https://www.afip.gob.ar/fe/qr/?p=fixture",
      fiscalSnapshot: authorizedSnapshot,
    },
    fiscal_snapshot: authorizedSnapshot,
    items: [{
      id: "item-1",
      product_id: "product-1",
      code: "P-1",
      description: "Aceite de girasol 1.5 L",
      cost_price: "3000.00",
      unit_price: "3960.00",
      quantity: "1.0",
      subtotal: "3960.00",
      added_at: "2026-12-02T21:03:31.768Z",
    }],
    cash_movement_ids: [],
  };
}

describe("mapApiSaleToBillState for authorized fiscal sales", () => {
  it("keeps the invoice number, snapshot and credit-note eligibility", () => {
    const mapped = mapApiSaleToBillState(sale() as never);

    expect(mapped.CAE?.nroComprobante).toBe(2);
    expect(mapped.sellerName).toBe("Javier Gonzalez");
    expect(mapped.CAE?.ptoVenta).toBe(1);
    expect(mapped.CAE?.CAE).toBe("86481135548238");
    expect(mapped.fiscalContext?.eligibleForFullCreditNote).toBe(true);
    expect(mapped.fiscalContext?.creditNote).toBeNull();
    expect(mapped.fiscalDiagnostic).toBeUndefined();
    expect(mapped.ptoVenta).toBe(1);
  });
});
