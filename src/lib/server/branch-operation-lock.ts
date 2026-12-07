import type { Prisma } from "@prisma/client";

/**
 * Serializes branch selection, branch cash-session opening, and feature disable
 * for one Business. All three operations must acquire this lock first.
 */
export const lockBusinessBranchOperations = async (
  tx: Prisma.TransactionClient,
  businessId: string,
): Promise<void> => {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Business" WHERE "id" = ${businessId} FOR UPDATE
  `;
  if (rows.length === 0) throw new Error("Negocio no encontrado.");
};
