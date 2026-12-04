/**
 * Resolves the human-readable seller for printed documents. The API already
 * sends the seller name for persisted sales; the fallbacks keep a historical
 * email address from leaking into a ticket when no name is available.
 */
export function getSellerPrintName(input: {
  sellerName?: string | null;
  seller?: string | null;
  sessionName?: string | null;
}): string {
  const name = input.sellerName?.trim();
  if (name) return name;

  const seller = input.seller?.trim();
  if (!seller) return input.sessionName?.trim() || "Vendedor";
  if (!seller.includes("@")) return seller;

  return input.sessionName?.trim() || seller.split("@")[0] || "Vendedor";
}
