export {
  printElement,
  printThermalReceipt,
  openPrintWindow,
  generateThermalReceipt,
  ESCPOS,
  type BrowserPrintOptions,
  type PrintOptions,
  type ThermalReceiptData,
} from "./BrowserPrint";

export {
  exportToPDF,
  downloadPDF,
  downloadElementAsPDF,
  captureElement,
  type PDFExportResult,
} from "./PDFExport";

export {
  getBillTypeDisplay,
  isAFIPAuthorized,
  getShortBillType,
  formatInvoiceNumberFull,
  AFIP_INVOICE_TYPES,
} from "@/lib/utils/bill-type";

export {
  PDF_STYLES,
  buildPDFHTML,
  type PDFTemplateOptions,
} from "./pdf-templates";

export { getDocumentPrintKind, buildReceiptBusinessInfo, buildCreditNotePrintContext, isCreditNotePrintContext, type DocumentPrintKind, type ReceiptBusinessInfo } from "./receipt-data";
