export interface ReportSeriesPoint {
  period: string;
  sales: number;
  returns: number;
}

export type ReportSeriesGranularity = "day" | "month";

export type ReportDocumentType = "INVOICE_A" | "INVOICE_B" | "INVOICE_C" | "REMITO" | "UNKNOWN";

export interface ReportDocumentAggregate {
  amount: number;
  count: number;
}

export type ReportDocumentTotals = Record<ReportDocumentType, ReportDocumentAggregate>;
