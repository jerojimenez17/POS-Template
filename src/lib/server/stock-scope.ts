import { Prisma, ProductStockMode } from "@prisma/client";
import { bulkUpdateStock } from "@/lib/batch-utils";

export interface ProductStockChange {
  productId: string;
  change: number;
  branchId?: string | null;
}

interface AggregatedProductChange {
  productId: string;
  change: number;
  branchIds: Set<string>;
  includesUnscopedChange: boolean;
}

/**
 * Applies stock deltas while keeping Product.amount as the Business total.
 * SHARED products use the legacy bulk update; BY_BRANCH products update both
 * their branch balance and the Business total under row locks.
 */
export const applyProductStockChanges = async (
  tx: Prisma.TransactionClient,
  businessId: string,
  changes: ProductStockChange[],
  allowNegativeStock: boolean,
): Promise<void> => {
  if (changes.length === 0) return;

  const grouped = new Map<string, AggregatedProductChange>();
  for (const change of changes) {
    if (!change.productId || !Number.isFinite(change.change)) {
      throw new Error("El movimiento de stock contiene datos inválidos.");
    }
    const current = grouped.get(change.productId) ?? {
      productId: change.productId,
      change: 0,
      branchIds: new Set<string>(),
      includesUnscopedChange: false,
    };
    current.change += change.change;
    if (change.branchId) current.branchIds.add(change.branchId);
    else current.includesUnscopedChange = true;
    grouped.set(change.productId, current);
  }

  const productIds = [...grouped.keys()].sort();
  const lockedProducts = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Product"
    WHERE "businessId" = ${businessId}
      AND "id" IN (${Prisma.join(productIds)})
    ORDER BY "id"
    FOR UPDATE
  `;
  if (lockedProducts.length !== productIds.length) {
    throw new Error("Uno o más productos no pertenecen a este negocio.");
  }

  const products = await tx.product.findMany({
    where: { businessId, id: { in: productIds } },
    select: { id: true, amount: true, stockMode: true },
  });
  const productById = new Map(products.map((product) => [product.id, product]));
  const sharedChanges: Array<{ id: string; change: number }> = [];

  for (const change of grouped.values()) {
    const product = productById.get(change.productId);
    if (!product) throw new Error("Producto no encontrado.");
    if (change.change === 0) continue;

    if (product.stockMode === ProductStockMode.SHARED) {
      sharedChanges.push({ id: product.id, change: change.change });
      continue;
    }

    if (change.branchIds.size !== 1 || change.includesUnscopedChange) {
      throw new Error("El stock por sucursal requiere una única sucursal para cada producto.");
    }
    const [branchId] = change.branchIds;
    if (!branchId) throw new Error("Selecciona una sucursal para modificar este producto.");

    const currentBalance = await tx.branchProductStock.findUnique({
      where: { branchId_productId: { branchId, productId: product.id } },
      select: { quantity: true },
    });
    const nextBranchQuantity = (currentBalance?.quantity ?? 0) + change.change;
    if (!allowNegativeStock && nextBranchQuantity < 0) {
      throw new Error(`Stock insuficiente en la sucursal para el producto ${product.id}.`);
    }
    if (!allowNegativeStock && product.amount + change.change < 0) {
      throw new Error(`Stock total insuficiente para el producto ${product.id}.`);
    }

    await tx.branchProductStock.upsert({
      where: { branchId_productId: { branchId, productId: product.id } },
      update: { quantity: nextBranchQuantity },
      create: { branchId, productId: product.id, quantity: nextBranchQuantity },
    });
    await tx.product.update({
      where: { id: product.id, businessId },
      data: { amount: { increment: change.change }, last_update: new Date() },
    });
  }

  if (sharedChanges.length > 0) {
    await bulkUpdateStock(tx, sharedChanges);
  }
};
