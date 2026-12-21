import { z } from "zod";
import Product from "@/models/Product";

const BILL_DRAFT_VERSION = 1;

// Persist only fields needed to resume the bill's product rows.
const persistedProductSchema = z.object({
  id: z.string(),
  cartRowId: z.string().optional(),
  code: z.string(),
  description: z.string(),
  price: z.number().finite(),
  salePrice: z.number().finite(),
  amount: z.number().finite(),
  unit: z.string(),
});

const persistedDraftSchema = z.object({
  version: z.literal(BILL_DRAFT_VERSION),
  products: z.array(persistedProductSchema),
});

export const serializeBillDraftProducts = (products: Product[]): string =>
  JSON.stringify({
    version: BILL_DRAFT_VERSION,
    products: products.map((product) => ({
      id: product.id,
      ...(product.cartRowId ? { cartRowId: product.cartRowId } : {}),
      code: product.code,
      description: product.description,
      price: product.price,
      salePrice: product.salePrice,
      amount: product.amount,
      unit: product.unit,
    })),
  });

export const parseBillDraftProducts = (serializedDraft: string): Product[] | null => {
  try {
    const parsed: unknown = JSON.parse(serializedDraft);
    const result = persistedDraftSchema.safeParse(parsed);
    if (!result.success) return null;

    return result.data.products.map((product) => Object.assign(new Product(), product));
  } catch {
    return null;
  }
};
