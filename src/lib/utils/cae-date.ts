/**
 * Formats an ARCA CAE expiration date for display in the UI.
 * ARCA commonly returns YYYYMMDD, while legacy rows may already contain an
 * ISO date or a formatted day/month/year string.
 */
export function formatCaeVencimiento(value?: string | null): string {
  const raw = value?.trim();
  if (!raw) return "";

  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(6, 8)}/${raw.slice(4, 6)}/${raw.slice(0, 4)}`;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return `${raw.slice(8, 10)}/${raw.slice(5, 7)}/${raw.slice(0, 4)}`;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    return `${raw.slice(8, 10)}/${raw.slice(5, 7)}/${raw.slice(0, 4)}`;
  }

  return raw;
}
