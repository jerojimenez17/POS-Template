"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  createOrRetryPaymentVoucherAction,
  getPaymentVoucherStatusAction,
  printPaymentVoucherAction,
  reconcilePaymentVoucherAction,
} from "@/actions/payment-voucher";
import { formatInvoiceNumberFull } from "@/lib/utils/bill-type";
import { buildPDFHTML, PDF_STYLES } from "@/lib/print";
import { PaymentVoucherRowAction } from "./PaymentVoucherRowAction";

type VoucherStatus = "NOT_REQUIRED" | "MISSING" | "FAILED" | "PENDING" | "ISSUING" | "AUTHORIZED" | "UNKNOWN";

interface Props {
  cashMovementId: string;
  amount: number;
  status: VoucherStatus;
  proposedBillType?: string;
  configuredPtoVentas: number[];
  businessName?: string;
  sellerName?: string;
  /** Accepts the legacy empty value only; fiscal Client data belongs to the account editor. */
  client?: null;
}

interface VoucherResolution {
  sourceStatus: VoucherStatus;
  status: VoucherStatus;
  proposedBillType?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export function PaymentVoucherRowActionClient({ cashMovementId, amount, status, proposedBillType, configuredPtoVentas, businessName = "Mi Comercio", sellerName }: Props) {
  const router = useRouter();
  const [resolution, setResolution] = useState<VoucherResolution | null>(null);
  const [statusErrorKey, setStatusErrorKey] = useState<string | null>(null);
  const [statusReadAttempt, setStatusReadAttempt] = useState(0);
  const currentStatusKey = `${cashMovementId}:${status}`;
  const effectiveStatus = resolution?.sourceStatus === status ? resolution.status : status;
  const effectiveProposedBillType = resolution?.sourceStatus === status
    ? resolution.proposedBillType
    : proposedBillType;

  useEffect(() => {
    if (status !== "PENDING" && status !== "ISSUING") return;
    let active = true;
    void getPaymentVoucherStatusAction({ cashMovementId }).then((voucher) => {
      if (!active) return;
      if (!voucher || typeof voucher.status !== "string" || !["NOT_REQUIRED", "MISSING", "FAILED", "PENDING", "ISSUING", "AUTHORIZED", "UNKNOWN"].includes(voucher.status)) {
        setStatusErrorKey(currentStatusKey);
        return;
      }
      setStatusErrorKey(null);
      setResolution({
        sourceStatus: status,
        status: voucher.status as VoucherStatus,
        ...(voucher.status === "FAILED" && typeof voucher.proposedBillType === "string"
          ? { proposedBillType: voucher.proposedBillType }
          : {}),
      });
    }).catch(() => {
      if (active) setStatusErrorKey(currentStatusKey);
    });
    return () => { active = false; };
  }, [cashMovementId, currentStatusKey, status, statusReadAttempt]);

  const createOrRetry = async (input: { cashMovementId: string; billType: string; ptoVenta: number }) => {
    const result = await createOrRetryPaymentVoucherAction({
      ...input,
      retry: effectiveStatus === "FAILED",
    });
    if (result.voucherStatus === "FAILED" || result.voucherStatus === "UNKNOWN") {
      setResolution({
        sourceStatus: status,
        status: result.voucherStatus,
        ...(result.voucherStatus === "FAILED" ? { proposedBillType: input.billType } : {}),
      });
      router.refresh();
      return result.voucherStatus;
    }
    router.refresh();
  };

  const reconcile = async (input: { cashMovementId: string }) => {
    try {
      const result = await reconcilePaymentVoucherAction(input);
      if (result.status === "UNKNOWN") {
        setResolution({ sourceStatus: status, status: "UNKNOWN" });
        return;
      }
      router.refresh();
    } catch {
      // A failed verification is never an authorization to issue again.
      setResolution({ sourceStatus: status, status: "UNKNOWN" });
    }
  };

  const print = async () => {
    const popup = window.open("", "_blank");
    if (!popup) throw new Error("payment_voucher_print_unavailable");
    try {
    const voucher = await printPaymentVoucherAction({ cashMovementId });
    if (!voucher) {
      throw new Error("payment_voucher_print_unavailable");
    }
    const snapshot = typeof voucher.fiscalSnapshot === "object" && voucher.fiscalSnapshot !== null
      ? voucher.fiscalSnapshot as Record<string, unknown>
      : {};
    const recipient = typeof voucher.recipient === "object" && voucher.recipient !== null
      ? voucher.recipient as Record<string, unknown>
      : {
          name: snapshot.client,
          ivaCondition: snapshot.clientIvaCondition,
          documentType: null,
          documentNumber: null,
        };
    let qrImage = "";
    if (typeof voucher.qrData === "string" && voucher.qrData) {
      try {
        const QRCode = (await import("qrcode")).default;
        qrImage = await QRCode.toDataURL(voucher.qrData);
      } catch {
        throw new Error("payment_voucher_print_unavailable");
      }
    }
    const total = typeof voucher.total === "number" ? voucher.total : amount;
    const pointOfSale = Number(voucher.pointOfSale);
    const invoiceNumber = Number(voucher.invoiceNumber);
    const formattedInvoiceNumber = formatInvoiceNumberFull(invoiceNumber, pointOfSale);
    if (!formattedInvoiceNumber) throw new Error("payment_voucher_print_unavailable");
    const dateValue = voucher.issuedAt;
    const issuedDate = dateValue instanceof Date ? dateValue : typeof dateValue === "string" ? new Date(dateValue) : null;
    const receiptDate = issuedDate && !Number.isNaN(issuedDate.getTime()) ? issuedDate : new Date();
    const documentType = typeof recipient.documentType === "string" ? recipient.documentType : undefined;
    const documentNumber = typeof recipient.documentNumber === "string" ? recipient.documentNumber : undefined;
    const clientName = typeof recipient.name === "string"
      ? recipient.name
      : typeof snapshot.client === "string" ? snapshot.client : undefined;
    const clientIvaCondition = typeof recipient.ivaCondition === "string"
      ? recipient.ivaCondition
      : typeof snapshot.clientIvaCondition === "string" ? snapshot.clientIvaCondition : undefined;
    const billType = typeof voucher.billType === "string" ? voucher.billType : "Factura B";
    const cae = typeof voucher.cae === "string" ? voucher.cae : "";
    const caeVencimiento = typeof voucher.caeVencimiento === "string" ? voucher.caeVencimiento : "";
    const qrData = typeof voucher.qrData === "string" ? voucher.qrData : "";
    const receiptData = {
      businessName,
      date: receiptDate,
      documentType,
      billType,
      seller: sellerName,
      paidMethod: "Pago parcial",
      client: clientName,
      clientIvaCondition,
      clientDocumentNumber: documentNumber,
      products: [{ description: "Pago parcial", amount: 1, unitPrice: total, subtotal: total }],
      subtotal: total,
      total,
      pointOfSale,
      invoiceNumber,
      cae: { cae, vencimiento: caeVencimiento, qrData, ptoVenta: pointOfSale },
    };
    const html = buildPDFHTML(receiptData, {
      invoiceNumber,
      pointOfSale,
      qrSvgDataUrl: qrImage || null,
    });
    popup.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(formattedInvoiceNumber)}</title><style>${PDF_STYLES}</style></head><body>${html}<script>window.onload=()=>window.print()</script></body></html>`);
    popup.document.close();
    } catch {
      popup.close();
      throw new Error("payment_voucher_print_unavailable");
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <PaymentVoucherRowAction
        cashMovementId={cashMovementId}
        amount={amount}
        status={effectiveStatus}
        proposedBillType={effectiveStatus === "FAILED" ? effectiveProposedBillType : undefined}
        configuredPtoVentas={configuredPtoVentas}
        onCreateOrRetry={createOrRetry}
        onReconcile={reconcile}
        onPrint={print}
      />
      {statusErrorKey === currentStatusKey && (
        <div className="flex flex-col items-end gap-1" role="alert">
          <p className="text-xs text-destructive">No se pudo consultar el estado de la factura.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setStatusErrorKey(null);
              setStatusReadAttempt((attempt) => attempt + 1);
            }}
          >
            Reintentar consulta
          </Button>
        </div>
      )}
    </div>
  );
}
