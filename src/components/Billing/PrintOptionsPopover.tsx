"use client";
import { useRef } from "react";
import { Printer, FileText, Download } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import BillState from "@/models/BillState";
import { Session } from "next-auth";
import { getBusinessBillingInfoAction } from "@/actions/business";
import { openPrintWindow, printThermalReceipt, exportToPDF, type ThermalReceiptData, buildPDFHTML, PDF_STYLES } from "@/lib/print";
import QRCode from "qrcode";
import { getBillTypeDisplay } from "@/lib/utils/bill-type";
import { formatLocalDate } from "@/utils/date";
import { buildReceiptBusinessInfo, type ReceiptBusinessInfo } from "@/lib/print/receipt-data";
import { toast } from "sonner";
import {
  repairOrphanedQrGrantAction,
  resolveOrderQrPrintDtoAction,
} from "@/actions/sales/qr-print";
import { reportQrRendererOutcome } from "@/lib/print/qr-renderer-outcome";

interface PrintOptionsPopoverProps {
  sale: BillState;
  session: Session | null;
  qzTrayEnabled?: boolean;
  showLabel?: boolean;
}

export default function PrintOptionsPopover({
  sale,
  session,
  qzTrayEnabled = false,
  showLabel = false,
}: PrintOptionsPopoverProps) {
  const repairAttempts = useRef(new Set<string>());


  const resolvePersistedQr = async (): Promise<string | null> => {
    const cae = sale.CAE?.CAE?.trim();
    if (!cae || !/^\d{14}$/.test(cae) || !sale.id) return null;
    try {
      let dto = await resolveOrderQrPrintDtoAction(sale.id);
      if (dto.qrKind === "none" && !repairAttempts.current.has(sale.id)
        && typeof repairOrphanedQrGrantAction === "function") {
        repairAttempts.current.add(sale.id);
        try {
          await repairOrphanedQrGrantAction(sale.id);
        } catch {
          // The read after repair (or failure) decides what can be printed.
        }
        dto = await resolveOrderQrPrintDtoAction(sale.id);
      }
      return dto.qrValue;
    } catch {
      return null;
    }
  };

  const createQrImage = async (qrValue: string | null): Promise<string | null> => {
    if (!qrValue) return null;
    try {
      const svgString = await QRCode.toString(qrValue, { type: "svg", margin: 0, width: 60 });
      if (typeof svgString !== "string" || !/<svg[\s>]/.test(svgString)) return null;
      return `data:image/svg+xml;base64,${btoa(svgString)}`;
    } catch {
      return null;
    }
  };

  const hasCAE = Boolean(sale.CAE?.CAE?.trim());
  const isRemito = !hasCAE;
  const billTypeDisplay = getBillTypeDisplay(sale.billType, sale.CAE?.CAE, isRemito);
  const saleDate = sale.date ? formatLocalDate(sale.date) : "";

  const getPrintData = (info: ReceiptBusinessInfo | null, qrValue: string | null): ThermalReceiptData => ({
    ...buildReceiptBusinessInfo(session?.user?.businessName || "Mi Comercio", sale.CAE?.CAE, info ?? undefined),
    date: sale.date || new Date(),
    documentType: sale.clientDocumentType || sale.typeDocument,
    billType: billTypeDisplay,
    seller: sale.seller || session?.user?.email || "",
    paidMethod: sale.paidMethod || "Efectivo",
    client: sale.client,
    clientIvaCondition: sale.clientIvaCondition,
    clientDocumentNumber: sale.clientDocumentNumber,
    products: sale.products.map((p) => ({
      description: p.description,
      amount: p.amount,
      unitPrice: p.salePrice,
      subtotal: p.salePrice * p.amount,
    })),
    subtotal: sale.products.reduce((sum, p) => sum + p.salePrice * p.amount, 0),
    discount:
      sale.discount > 0 ? sale.discount : undefined,
    discountAmount:
      sale.discount > 0
        ? sale.products.reduce((sum, p) => sum + p.salePrice * p.amount, 0) *
          (sale.discount / 100)
        : undefined,
    total:
      sale.totalWithDiscount ||
      sale.products.reduce((sum, p) => sum + p.salePrice * p.amount, 0) *
        (1 - sale.discount / 100),
    pointOfSale: sale.ptoVenta ?? sale.CAE?.ptoVenta,
    invoiceNumber: sale.CAE?.nroComprobante,
    cae: sale.CAE?.CAE?.trim()
      ? {
          cae: sale.CAE.CAE,
          vencimiento: sale.CAE.vencimiento,
          qrValue,
          ptoVenta: sale.CAE.ptoVenta ?? sale.ptoVenta,
        }
      : undefined,
  });

  const handlePrintThermal = async () => {
    const targetWindow = openPrintWindow("Preparando impresión", "Preparando comprobante térmico...");
    try {
      const [info, qrValue] = await Promise.all([
        hasCAE ? getBusinessBillingInfoAction() : Promise.resolve(null),
        resolvePersistedQr(),
      ]);
      const receiptData = getPrintData(info, qrValue);
      const printed = await printThermalReceipt(receiptData, qzTrayEnabled, targetWindow);
      if (!printed) {
        targetWindow?.close();
        toast.error("Chrome bloqueó la ventana de impresión. Permití las ventanas emergentes para este sitio e intentá nuevamente.");
      }
    } catch (error) {
      targetWindow?.close();
      toast.error("No se pudo preparar la impresión térmica.");
      console.error("Thermal receipt print failed", error);
    }
  };

  const handlePrintPDF = async () => {
    const targetWindow = openPrintWindow("Generando PDF", "Generando comprobante, por favor espere...");
    let content: HTMLDivElement | null = null;
    try {
      const [info, qrValue] = await Promise.all([
        hasCAE ? getBusinessBillingInfoAction() : Promise.resolve(null),
        resolvePersistedQr(),
      ]);
      const receiptData = getPrintData(info, qrValue);
      const qrSvgDataUrl = await createQrImage(qrValue);
      if (qrValue) {
        reportQrRendererOutcome("pdf", qrSvgDataUrl ? "generated" : "failed");
      }
      content = document.createElement("div");
      content.innerHTML = buildPDFHTML(receiptData, {
        invoiceNumber: sale.CAE?.nroComprobante,
        pointOfSale: sale.ptoVenta ?? sale.CAE?.ptoVenta,
        qrSvgDataUrl,
      });

      const styleEl = document.createElement("style");
      styleEl.textContent = PDF_STYLES;
      content.insertBefore(styleEl, content.firstChild);
      document.body.appendChild(content);

      const filename = hasCAE 
        ? `Factura_${sale.CAE?.nroComprobante || "000000000000"}`
        : `Comprobante_${sale.id || Date.now()}`;
      
      const result = await exportToPDF(content, {
        documentTitle: filename,
        format: "a4",
        orientation: "portrait",
        margin: 10,
        filename: filename,
        targetWindow,
      });
      if (result === "downloaded") {
        toast.info("Chrome bloqueó la ventana; el PDF se descargó. Abrilo para imprimirlo.");
      }
      reportQrRendererOutcome("pdf", "submitted");
    } catch (error) {
      reportQrRendererOutcome("pdf", "failed");
      targetWindow?.close();
      toast.error("No se pudo generar el PDF.");
      console.error("PDF Export error", error);
    } finally {
      content?.remove();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={showLabel ? "default" : "icon"}
          aria-label={`Imprimir venta del ${saleDate}; opciones de impresión`}
          className={`${showLabel ? "min-h-11 gap-1 px-2 md:min-h-10 md:px-1" : "h-10 w-10"} text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300`}
        >
          <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
          {showLabel && <span className="text-sm md:hidden">Imprimir</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 border border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <DropdownMenuItem onClick={handlePrintThermal} className="focus:bg-slate-100 focus:text-slate-950 dark:focus:bg-slate-800 dark:focus:text-white">
          <Printer className="mr-2 h-4 w-4" />
          Impresión Térmica
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handlePrintPDF} className="focus:bg-slate-100 focus:text-slate-950 dark:focus:bg-slate-800 dark:focus:text-white">
          <FileText className="mr-2 h-4 w-4" />
          Generar PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
