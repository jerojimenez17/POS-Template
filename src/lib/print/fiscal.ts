import { normalizeBillType } from "@/lib/utils/bill-type";
import { normalizeIvaCondition } from "./receipt-data";

export interface FiscalPrintTaxGroup {
  rate: number;
  base: number;
  amount: number;
}

export interface FiscalPrintTax {
  receiverLegend: string;
  ivaGroups: FiscalPrintTaxGroup[];
  net: number;
  vat: number;
  ivaContained: number;
  nonTaxed: number;
  exempt: number;
  otherTaxes: number;
  showIvaBreakdown: boolean;
  isConsumerFinal: boolean;
  isResponsible: boolean;
  isMonotributista: boolean;
  isExempt: boolean;
  isInvoiceC: boolean;
  legends: string[];
}

export interface FiscalPrintTaxInput {
  billType?: string | null;
  clientIvaCondition?: string | null;
  total: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizedCondition(value?: string | null): string {
  return normalizeIvaCondition(value)?.toUpperCase() ?? "";
}

/**
 * Builds the fiscal portion of an authorized invoice receipt from the data the
 * frontend already has. Prices in this POS are gross (IVA included), so the
 * taxable base is derived from the total and the standard 21% rate.
 */
export function buildFiscalPrintTax(input: FiscalPrintTaxInput): FiscalPrintTax {
  const total = roundMoney(Math.max(0, Number(input.total) || 0));
  const billType = normalizeBillType(input.billType) ?? "";
  const condition = normalizedCondition(input.clientIvaCondition);
  const isInvoiceC = /^FACTURA C$/i.test(billType);
  const isExempt = condition.includes("EXENTO");
  const isMonotributista = condition.includes("MONOTRIBUT");
  const isResponsible = condition.includes("RESPONSABLE");
  const isConsumerFinal = !isExempt && !isMonotributista && !isResponsible;

  const ivaGroups: FiscalPrintTaxGroup[] = [];
  let net = total;
  let vat = 0;
  let exempt = 0;

  if (isExempt) {
    net = 0;
    exempt = total;
  } else if (!isInvoiceC) {
    net = roundMoney(total / 1.21);
    vat = roundMoney(total - net);
    if (vat > 0) {
      ivaGroups.push({ rate: 21, base: net, amount: vat });
    }
  }

  const showIvaBreakdown = !isInvoiceC && !isExempt
    && (isResponsible || isMonotributista || /^FACTURA A$/i.test(billType));

  const receiverLegend = isExempt
    ? "A EXENTO"
    : isMonotributista
      ? "A MONOTRIBUTISTA"
      : isResponsible
        ? "A RESPONSABLE INSCRIPTO"
        : "A CONSUMIDOR FINAL";

  const legends: string[] = [];
  if (isMonotributista) {
    legends.push(
      "El crédito fiscal discriminado en el presente comprobante, sólo podrá ser computado a efectos del Régimen de Sostenimiento e Inclusión Fiscal para Pequeños Contribuyentes de la Ley N° 27.618.",
    );
  } else if (isConsumerFinal && !isInvoiceC) {
    legends.push("Régimen de Transparencia Fiscal al Consumidor (Ley 27.743).");
  }

  return {
    receiverLegend,
    ivaGroups,
    net,
    vat,
    ivaContained: isInvoiceC || isExempt ? 0 : vat,
    nonTaxed: 0,
    exempt,
    otherTaxes: 0,
    showIvaBreakdown,
    isConsumerFinal,
    isResponsible,
    isMonotributista,
    isExempt,
    isInvoiceC,
    legends,
  };
}


export interface FiscalCategoryInput {
  billTypeLabel?: string | null;
  pointOfSale?: number | string | null;
  invoiceNumber?: number | string | null;
  date: Date;
}

function positiveDigits(value: number | string | null | undefined): string | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? String(value) : null;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  return /^\d+$/.test(text) && !/^0+$/.test(text) ? text : null;
}

/**
 * Builds the category header copied from the reference ticket printer:
 * "A CONSUMIDOR FINAL", "A EXENTO" or "TIQUE FACTURA A", followed by
 * point of sale, voucher number, date and time.
 */
export function buildFiscalCategoryLines(
  tax: FiscalPrintTax,
  input: FiscalCategoryInput,
): string[] {
  const billType = input.billTypeLabel?.trim();
  const isTicketForRegisteredBuyer = tax.isResponsible || tax.isMonotributista;
  const title = isTicketForRegisteredBuyer
    ? `TIQUE ${(billType || "FACTURA A").toUpperCase()}`
    : tax.receiverLegend;
  const point = positiveDigits(input.pointOfSale);
  const number = positiveDigits(input.invoiceNumber);
  const date = new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(input.date);
  const time = new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(input.date);

  if (isTicketForRegisteredBuyer) {
    return [
      title,
      tax.receiverLegend,
      ...(point && number ? [`Nro. ${point.padStart(3, "0")}-${number.padStart(8, "0")}`] : []),
      `Fecha ${date} Hora: ${time}`,
    ];
  }

  return [
    title,
    ...(point ? [`P.V. Nro.: ${point.padStart(3, "0")}`] : []),
    ...(number ? [`Nro. T. ${number.padStart(8, "0")}`] : []),
    `Fecha ${date} Hora: ${time}`,
  ];

}
