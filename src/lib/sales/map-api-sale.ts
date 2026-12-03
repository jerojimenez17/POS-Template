import type BillState from "@/models/BillState";
import { mapOrderToBillState } from "@/actions/sales/history";

export type ApiSaleLine = {
  id: string;
  product_id: string | null;
  code: string | null;
  description: string | null;
  cost_price: string;
  unit_price: string;
  quantity: string;
  subtotal: string;
  added_at: string;
};

export type ApiSale = {
  id: string;
  date: string;
  total: string;
  status: string;
  paid_status: string;
  notes: string | null;
  payment_method: string | null;
  payment_method2: string | null;
  total_method2: string | null;
  discount_percentage: string;
  discount_amount: string;
  seller: string | null;
  seller_name: string | null;
  client_id: string | null;
  client_name: string | null;
  client_iva_condition: string | null;
  client_document_type: string | null;
  client_document_number: string | null;
  cashbox_session_id: string | null;
  bill_type: string | null;
  afip_voucher_type: number | null;
  invoice_number: number | null;
  invoice_point_of_sale: number | null;
  invoice_issued_at: string | null;
  cae: Record<string, unknown> | null;
  fiscal_snapshot: Record<string, unknown> | null;
  items: ApiSaleLine[];
  cash_movement_ids: string[];
};

export function mapApiSaleToBillState(sale: ApiSale): BillState {
  const total = Number(sale.total);
  const discountAmount = Number(sale.discount_amount);
  const rawCae = sale.cae
    ? {
        ...sale.cae,
        nroComprobante:
          sale.invoice_number ??
          (sale.cae.nroComprobante as number | string | undefined) ??
          0,
        ptoVenta:
          sale.invoice_point_of_sale ??
          (sale.cae.ptoVenta as number | string | undefined),
        vencimiento:
          (sale.cae.vencimiento as string | undefined) ??
          (sale.cae.CAEFchVto as string | undefined) ??
          "",
      }
    : null;
  return mapOrderToBillState({
    id: sale.id,
    date: new Date(sale.date),
    total: total + discountAmount,
    status: sale.status,
    paidStatus: sale.paid_status,
    seller: sale.seller,
    sellerName: sale.seller_name ?? undefined,
    paymentMethod: sale.payment_method,
    paymentMethod2: sale.payment_method2,
    totalMethod2:
      sale.total_method2 === null ? null : Number(sale.total_method2),
    discountPercentage: Number(sale.discount_percentage),
    discountAmount,
    clientId: sale.client_id,
    client: sale.client_name ? { name: sale.client_name } : null,
    clientIvaCondition: sale.client_iva_condition,
    clientDocumentType: sale.client_document_type,
    clientDocumentNumber: sale.client_document_number,
    CAE: rawCae,
    billType: sale.bill_type,
    afipVoucherType: sale.afip_voucher_type,
    invoiceNumber: sale.invoice_number,
    invoicePointOfSale: sale.invoice_point_of_sale,
    invoiceIssuedAt: sale.invoice_issued_at
      ? new Date(sale.invoice_issued_at)
      : undefined,
    fiscalSnapshot: sale.fiscal_snapshot,
    items: sale.items.map((item) => ({
      id: item.id,
      productId: item.product_id,
      code: item.code,
      description: item.description,
      costPrice: Number(item.cost_price),
      price: Number(item.unit_price),
      quantity: Number(item.quantity),
      subTotal: Number(item.subtotal),
    })),
  } as never);
}
