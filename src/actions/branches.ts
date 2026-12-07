"use server";

import { MovementType, Prisma, ProductStockMode, UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { revalidateTag } from "next/cache";
import { fail } from "@/lib/action-result";
import { ALL_BRANCHES_VALUE, type BranchContextView } from "@/types/branch-context";
import {
  resolveBranchScope,
  toBranchContextView,
} from "@/lib/server/branch-context";
import { lockBusinessBranchOperations } from "@/lib/server/branch-operation-lock";
import { validateBranchStockAllocations } from "@/lib/branch-stock";

const EMPTY_BRANCH_CONTEXT: BranchContextView = {
  featureEnabled: false,
  scope: "legacy",
  selectedBranchId: null,
  selectedBranchName: null,
  branches: [],
  canSelect: false,
};

const getBranchContextForSession = async (
  user: { id?: string | null; businessId?: string | null; role?: string | null },
): Promise<BranchContextView> => {
  const businessId = user?.businessId;
  const userId = user?.id;
  if (!businessId || !userId || !user.role) return EMPTY_BRANCH_CONTEXT;

  const persistedUser = await db.user.findFirst({
    where: { id: userId, businessId },
    select: { role: true },
  });
  if (!persistedUser) return EMPTY_BRANCH_CONTEXT;

  const actor = { userId, businessId, role: persistedUser.role };
  const scope = await resolveBranchScope(actor);
  if (!scope.featureEnabled) return toBranchContextView(scope, [], persistedUser.role);

  if (persistedUser.role === "ADMIN") {
    const branches = await db.branch.findMany({
      where: { businessId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    return toBranchContextView(scope, branches, persistedUser.role);
  }

  return toBranchContextView(scope, [], persistedUser.role);
};

export const getBranchContextAction = async (): Promise<BranchContextView> => {
  const session = await auth();
  if (!session?.user) return EMPTY_BRANCH_CONTEXT;

  try {
    return await getBranchContextForSession(session.user);
  } catch (error) {
    console.error("Error resolving branch context:", error);
    return EMPTY_BRANCH_CONTEXT;
  }
};

export type SetActiveBranchResult =
  | { success: true; data: BranchContextView }
  | { success: false; error: string };

type BranchAdminActor =
  | { businessId: string; userId: string }
  | { error: string };

const branchNameSchema = z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(80);

const requireBranchAdmin = async (): Promise<BranchAdminActor> => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  const userId = session?.user?.id;
  if (!businessId || !userId || session.user.role !== UserRole.ADMIN) {
    return { error: "No autorizado" };
  }

  const persistedUser = await db.user.findFirst({
    where: { id: userId, businessId },
    select: { role: true },
  });
  if (persistedUser?.role !== UserRole.ADMIN) return { error: "No autorizado" };

  const features = await db.businessFeatures.findUnique({
    where: { businessId },
    select: { hasBranches: true },
  });
  if (features?.hasBranches !== true) {
    return { error: "Las sucursales no están habilitadas para este negocio." };
  }

  return { businessId, userId };
};

const validateBranchAdminTransaction = async (
  tx: Prisma.TransactionClient,
  actor: { businessId: string; userId: string },
): Promise<string | null> => {
  const [user, features] = await Promise.all([
    tx.user.findFirst({
      where: { id: actor.userId, businessId: actor.businessId },
      select: { role: true },
    }),
    tx.businessFeatures.findUnique({
      where: { businessId: actor.businessId },
      select: { hasBranches: true },
    }),
  ]);
  if (user?.role !== UserRole.ADMIN) return "No autorizado";
  if (features?.hasBranches !== true) return "Las sucursales no están habilitadas para este negocio.";
  return null;
};

export const getBranchAdminDataAction = async () => {
  const actor = await requireBranchAdmin();
  if ("error" in actor) return fail(actor.error);

  try {
    const [branches, sellers] = await Promise.all([
      db.branch.findMany({
        where: { businessId: actor.businessId },
        select: { id: true, name: true, isActive: true, createdAt: true },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
      }),
      db.user.findMany({
        where: { businessId: actor.businessId, role: UserRole.USER },
        select: {
          id: true,
          name: true,
          email: true,
          branchId: true,
          branch: { select: { name: true, isActive: true } },
        },
        orderBy: [{ name: "asc" }, { email: "asc" }],
      }),
    ]);
    return { success: true, data: { branches, sellers } };
  } catch (error) {
    console.error("Error loading branch administration:", error);
    return fail("No se pudo cargar la administración de sucursales.");
  }
};

export const createBranchAction = async (input: unknown) => {
  const parsed = z.object({ name: branchNameSchema }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Nombre de sucursal inválido.");

  const actor = await requireBranchAdmin();
  if ("error" in actor) return fail(actor.error);

  try {
    const result = await db.$transaction(async (tx) => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };

      const branch = await tx.branch.create({
        data: { businessId: actor.businessId, name: parsed.data.name },
        select: { id: true, name: true, isActive: true, createdAt: true },
      });
      return { branch };
    });
    if ("error" in result && result.error) return fail(result.error);
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: true, data: result.branch };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return fail("Ya existe una sucursal con ese nombre.");
    }
    console.error("Error creating branch:", error);
    return fail("No se pudo crear la sucursal.");
  }
};

export const assignSellerBranchAction = async (input: unknown) => {
  const parsed = z.object({
    userId: z.string().trim().min(1),
    branchId: z.string().trim().min(1).nullable(),
  }).safeParse(input);
  if (!parsed.success) return fail("Datos de asignación inválidos.");

  const actor = await requireBranchAdmin();
  if ("error" in actor) return fail(actor.error);

  try {
    const result = await db.$transaction(async (tx) => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };

      const seller = await tx.user.findFirst({
        where: { id: parsed.data.userId, businessId: actor.businessId, role: UserRole.USER },
        select: { id: true, branchId: true },
      });
      if (!seller) return { error: "El vendedor no pertenece a este negocio." };

      if (parsed.data.branchId) {
        const branch = await tx.branch.findFirst({
          where: { id: parsed.data.branchId, businessId: actor.businessId, isActive: true },
          select: { id: true },
        });
        if (!branch) return { error: "La sucursal no existe, está inactiva o no pertenece a este negocio." };
      }

      const openSession = await tx.cashboxSession.findFirst({
        where: { userId: seller.id, businessId: actor.businessId, status: "OPEN" },
        select: { id: true },
      });
      if (openSession && seller.branchId !== parsed.data.branchId) {
        return { error: "Cierra la sesión de caja del vendedor antes de cambiar su sucursal." };
      }

      await tx.user.update({
        where: { id: seller.id },
        data: { branchId: parsed.data.branchId },
      });
      return { success: true as const };
    });
    if ("error" in result && result.error) return fail(result.error);
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: true };
  } catch (error) {
    console.error("Error assigning seller branch:", error);
    return fail("No se pudo asignar el vendedor a la sucursal.");
  }
};

export const setBranchActiveAction = async (input: unknown) => {
  const parsed = z.object({ branchId: z.string().trim().min(1), isActive: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("Datos de sucursal inválidos.");

  const actor = await requireBranchAdmin();
  if ("error" in actor) return fail(actor.error);

  try {
    const result = await db.$transaction(async (tx) => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };

      const branch = await tx.branch.findFirst({
        where: { id: parsed.data.branchId, businessId: actor.businessId },
        select: { id: true, isActive: true },
      });
      if (!branch) return { error: "La sucursal no existe o no pertenece a este negocio." };

      if (!parsed.data.isActive && branch.isActive) {
        const openSession = await tx.cashboxSession.findFirst({
          where: {
            businessId: actor.businessId,
            status: "OPEN",
            OR: [
              { branchId: branch.id },
              { cashbox: { branchId: branch.id } },
            ],
          },
          select: { id: true },
        });
        if (openSession) return { error: "Cierra las cajas abiertas de esta sucursal antes de desactivarla." };
      }

      await tx.branch.update({
        where: { id: branch.id },
        data: { isActive: parsed.data.isActive },
      });
      return { success: true as const };
    });
    if ("error" in result && result.error) return fail(result.error);
    revalidateTag(CACHE_TAGS.BUSINESS, "max");
    return { success: true };
  } catch (error) {
    console.error("Error updating branch status:", error);
    return fail("No se pudo actualizar el estado de la sucursal.");
  }
};

export interface BranchProductPriceState {
  branchId: string;
  branchName: string;
  globalSalePrice: number;
  overrideSalePrice: number | null;
  effectiveSalePrice: number;
}

export type BranchPriceMutationResult =
  | { success: true; branchName: string }
  | { success: false; error: string };

const branchPriceInputSchema = z.object({
  productId: z.string().trim().min(1),
  branchId: z.string().trim().min(1),
  salePrice: z.number().finite().nonnegative(),
});

export const getBranchProductPriceAction = async (productId: string) => {
  const actor = await requireBranchAdmin();
  if ("error" in actor) return fail(actor.error);

  try {
    const scope = await resolveBranchScope({ ...actor, role: UserRole.ADMIN });
    if (scope.scope !== "branch" || !scope.branchId || !scope.branchName) {
      return fail("Selecciona una sucursal concreta para consultar su precio.");
    }

    const product = await db.product.findFirst({
      where: { id: productId, businessId: actor.businessId },
      select: { id: true, salePrice: true },
    });
    if (!product) return fail("El producto no existe o no pertenece a este negocio.");

    const override = await db.branchProductPrice.findUnique({
      where: { branchId_productId: { branchId: scope.branchId, productId: product.id } },
      select: { salePrice: true },
    });
    return {
      success: true,
      data: {
        branchId: scope.branchId,
        branchName: scope.branchName,
        globalSalePrice: product.salePrice,
        overrideSalePrice: override?.salePrice ?? null,
        effectiveSalePrice: override?.salePrice ?? product.salePrice,
      } satisfies BranchProductPriceState,
    };
  } catch (error) {
    console.error("Error reading branch product price:", error);
    return fail("No se pudo consultar el precio de la sucursal.");
  }
};

const getSelectedBranchInTransaction = async (
  tx: Prisma.TransactionClient,
  actor: { businessId: string; userId: string },
): Promise<{ branchId: string; branchName: string } | { error: string }> => {
  const user = await tx.user.findFirst({
    where: { id: actor.userId, businessId: actor.businessId },
    select: {
      role: true,
      selectedBranchId: true,
      selectedBranch: { select: { id: true, name: true, businessId: true, isActive: true } },
    },
  });
  const branch = user?.selectedBranch;
  if (user?.role !== UserRole.ADMIN) return { error: "No autorizado" };
  if (!user.selectedBranchId || !branch || !branch.isActive || branch.businessId !== actor.businessId) {
    return { error: "Selecciona una sucursal activa antes de modificar precios." };
  }
  return { branchId: branch.id, branchName: branch.name };
};

export const setBranchProductPriceAction = async (input: unknown): Promise<BranchPriceMutationResult> => {
  const parsed = branchPriceInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "El precio debe ser un número válido igual o mayor a cero." };
  const actor = await requireBranchAdmin();
  if ("error" in actor) return { success: false, error: actor.error };

  try {
    const result = await db.$transaction(async (tx): Promise<{ branchName: string } | { error: string }> => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };
      const branchResult = await getSelectedBranchInTransaction(tx, actor);
      if ("error" in branchResult) return branchResult;
      if (branchResult.branchId !== parsed.data.branchId) {
        return { error: "La sucursal activa cambió. Vuelve a cargar el producto antes de guardar." };
      }

      const product = await tx.product.findFirst({
        where: { id: parsed.data.productId, businessId: actor.businessId },
        select: { id: true },
      });
      if (!product) return { error: "El producto no existe o no pertenece a este negocio." };

      await tx.branchProductPrice.upsert({
        where: {
          branchId_productId: { branchId: branchResult.branchId, productId: product.id },
        },
        update: { salePrice: parsed.data.salePrice },
        create: {
          branchId: branchResult.branchId,
          productId: product.id,
          salePrice: parsed.data.salePrice,
        },
      });
      return { branchName: branchResult.branchName };
    });

    if ("error" in result) return { success: false, error: result.error };
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true, branchName: result.branchName };
  } catch (error) {
    console.error("Error saving branch product price:", error);
    return { success: false, error: "No se pudo guardar el precio de la sucursal." };
  }
};

export const resetBranchProductPriceAction = async (input: unknown): Promise<BranchPriceMutationResult> => {
  const parsed = z.object({
    productId: z.string().trim().min(1),
    branchId: z.string().trim().min(1),
  }).safeParse(input);
  if (!parsed.success) return { success: false, error: "Datos de precio inválidos." };
  const actor = await requireBranchAdmin();
  if ("error" in actor) return { success: false, error: actor.error };

  try {
    const result = await db.$transaction(async (tx): Promise<{ branchName: string } | { error: string }> => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };
      const branchResult = await getSelectedBranchInTransaction(tx, actor);
      if ("error" in branchResult) return branchResult;
      if (branchResult.branchId !== parsed.data.branchId) {
        return { error: "La sucursal activa cambió. Vuelve a cargar el producto antes de guardar." };
      }

      const product = await tx.product.findFirst({
        where: { id: parsed.data.productId, businessId: actor.businessId },
        select: { id: true },
      });
      if (!product) return { error: "El producto no existe o no pertenece a este negocio." };

      await tx.branchProductPrice.deleteMany({
        where: { branchId: branchResult.branchId, productId: product.id },
      });
      return { branchName: branchResult.branchName };
    });

    if ("error" in result) return { success: false, error: result.error };
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true, branchName: result.branchName };
  } catch (error) {
    console.error("Error resetting branch product price:", error);
    return { success: false, error: "No se pudo restablecer el precio general." };
  }
};

export interface ProductBranchStockState {
  stockMode: ProductStockMode;
  businessTotal: number;
  branches: Array<{ id: string; name: string; isActive: boolean; quantity: number | null }>;
}

const stockModeInputSchema = z.object({
  productId: z.string().trim().min(1),
  stockMode: z.nativeEnum(ProductStockMode),
  allocations: z.array(z.object({
    branchId: z.string().trim().min(1),
    quantity: z.number().finite().nonnegative(),
  })).optional(),
  confirmConsolidation: z.boolean().optional(),
});

export const getProductBranchStockStateAction = async (productId: string) => {
  const parsedProductId = z.string().trim().min(1).safeParse(productId);
  if (!parsedProductId.success) return fail("Producto inválido.");
  const actor = await requireBranchAdmin();
  if ("error" in actor) return fail(actor.error);

  try {
    const [product, branches, stockRows] = await Promise.all([
      db.product.findFirst({
        where: { id: parsedProductId.data, businessId: actor.businessId },
        select: { id: true, amount: true, stockMode: true },
      }),
      db.branch.findMany({
        where: { businessId: actor.businessId },
        select: { id: true, name: true, isActive: true },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
      }),
      db.branchProductStock.findMany({
        where: { productId: parsedProductId.data, branch: { businessId: actor.businessId } },
        select: { branchId: true, quantity: true },
      }),
    ]);
    if (!product) return fail("El producto no existe o no pertenece a este negocio.");

    const quantities = new Map(stockRows.map((row) => [row.branchId, row.quantity]));
    return {
      success: true,
      data: {
        stockMode: product.stockMode,
        businessTotal: product.amount,
        branches: branches.map((branch) => ({
          ...branch,
          quantity: product.stockMode === ProductStockMode.BY_BRANCH
            ? quantities.get(branch.id) ?? 0
            : null,
        })),
      } satisfies ProductBranchStockState,
    };
  } catch (error) {
    console.error("Error reading branch product stock:", error);
    return fail("No se pudo consultar el stock del producto.");
  }
};

export interface ProductStockModeUpdateData {
  stockMode: ProductStockMode;
  businessTotal: number;
}

export type ProductStockModeUpdateResult =
  | { success: true; data: ProductStockModeUpdateData }
  | { success: false; error: string };

export const configureProductStockModeAction = async (input: unknown): Promise<ProductStockModeUpdateResult> => {
  const parsed = stockModeInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Configuración de stock inválida." };
  const actor = await requireBranchAdmin();
  if ("error" in actor) return { success: false, error: actor.error };

  try {
    const result = await db.$transaction(async (tx): Promise<ProductStockModeUpdateData | { error: string }> => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };

      const lockedProducts = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Product"
        WHERE "id" = ${parsed.data.productId} AND "businessId" = ${actor.businessId}
        FOR UPDATE
      `;
      if (lockedProducts.length !== 1) return { error: "El producto no existe o no pertenece a este negocio." };

      const product = await tx.product.findFirst({
        where: { id: parsed.data.productId, businessId: actor.businessId },
        select: { id: true, amount: true, stockMode: true },
      });
      if (!product) return { error: "El producto no existe o no pertenece a este negocio." };
      if (product.stockMode === parsed.data.stockMode) {
        return { stockMode: product.stockMode, businessTotal: product.amount };
      }

      if (parsed.data.stockMode === ProductStockMode.BY_BRANCH) {
        const branches = await tx.branch.findMany({
          where: { businessId: actor.businessId, isActive: true },
          select: { id: true },
          orderBy: { id: "asc" },
        });
        const allocation = validateBranchStockAllocations(
          product.amount,
          branches.map((branch) => branch.id),
          parsed.data.allocations ?? [],
        );
        if (!allocation.success) return { error: allocation.error };

        await tx.branchProductStock.createMany({
          data: allocation.allocations.map((item) => ({
            branchId: item.branchId,
            productId: product.id,
            quantity: item.quantity,
          })),
        });
        await tx.product.update({
          where: { id: product.id, businessId: actor.businessId },
          data: { stockMode: ProductStockMode.BY_BRANCH, last_update: new Date() },
        });
        return { stockMode: ProductStockMode.BY_BRANCH, businessTotal: product.amount };
      }

      if (!parsed.data.confirmConsolidation) {
        return { error: "Confirma la consolidación del stock por sucursal en un único stock del negocio." };
      }
      const stockRows = await tx.branchProductStock.findMany({
        where: { productId: product.id },
        select: { quantity: true },
      });
      const stockTotal = stockRows.reduce((sum, row) => sum + row.quantity, 0);
      if (Math.abs(stockTotal - product.amount) > 0.0001) {
        return { error: "El stock por sucursal no coincide con el total. Revisa las existencias antes de consolidar." };
      }

      await tx.branchProductStock.deleteMany({ where: { productId: product.id } });
      await tx.product.update({
        where: { id: product.id, businessId: actor.businessId },
        data: { stockMode: ProductStockMode.SHARED, last_update: new Date() },
      });
      return { stockMode: ProductStockMode.SHARED, businessTotal: product.amount };
    });

    if ("error" in result) return { success: false, error: result.error };
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true, data: result };
  } catch (error) {
    console.error("Error configuring product stock mode:", error);
    return { success: false, error: "No se pudo actualizar el modo de stock del producto." };
  }
};

const branchStockAdjustmentSchema = z.object({
  productId: z.string().trim().min(1),
  branchId: z.string().trim().min(1),
  mode: z.enum(["set", "add", "subtract"]),
  quantity: z.number().finite().nonnegative(),
});

export interface BranchStockAdjustmentData {
  quantity: number;
  businessTotal: number;
}

export type BranchStockAdjustmentResult =
  | { success: true; data: BranchStockAdjustmentData }
  | { success: false; error: string };

export const adjustBranchProductStockAction = async (input: unknown): Promise<BranchStockAdjustmentResult> => {
  const parsed = branchStockAdjustmentSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Datos de ajuste de stock inválidos." };
  const actor = await requireBranchAdmin();
  if ("error" in actor) return { success: false, error: actor.error };

  try {
    const result = await db.$transaction(async (tx): Promise<BranchStockAdjustmentData | { error: string }> => {
      await lockBusinessBranchOperations(tx, actor.businessId);
      const authorizationError = await validateBranchAdminTransaction(tx, actor);
      if (authorizationError) return { error: authorizationError };
      const branchResult = await getSelectedBranchInTransaction(tx, actor);
      if ("error" in branchResult) return branchResult;
      if (branchResult.branchId !== parsed.data.branchId) {
        return { error: "La sucursal activa cambió. Vuelve a cargar el producto antes de ajustar el stock." };
      }

      const lockedProducts = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Product"
        WHERE "id" = ${parsed.data.productId} AND "businessId" = ${actor.businessId}
        FOR UPDATE
      `;
      if (lockedProducts.length !== 1) return { error: "El producto no existe o no pertenece a este negocio." };

      const [product, features] = await Promise.all([
        tx.product.findFirst({
          where: { id: parsed.data.productId, businessId: actor.businessId },
          select: { id: true, amount: true, stockMode: true },
        }),
        tx.businessFeatures.findUnique({
          where: { businessId: actor.businessId },
          select: { hasNegativeStock: true },
        }),
      ]);
      if (!product) return { error: "El producto no existe o no pertenece a este negocio." };
      if (product.stockMode !== ProductStockMode.BY_BRANCH) {
        return { error: "Este producto usa stock compartido. Modifica su cantidad general." };
      }

      const stockRows = await tx.branchProductStock.findMany({
        where: { productId: product.id },
        select: { quantity: true },
      });
      const knownTotal = stockRows.reduce((sum, row) => sum + row.quantity, 0);
      if (Math.abs(knownTotal - product.amount) > 0.0001) {
        return { error: "El stock por sucursal no coincide con el total. Revisa la configuración antes de ajustar." };
      }

      const current = await tx.branchProductStock.findUnique({
        where: { branchId_productId: { branchId: branchResult.branchId, productId: product.id } },
        select: { quantity: true },
      });
      const currentQuantity = current?.quantity ?? 0;
      const nextQuantity = parsed.data.mode === "set"
        ? parsed.data.quantity
        : parsed.data.mode === "add"
          ? currentQuantity + parsed.data.quantity
          : currentQuantity - parsed.data.quantity;
      const delta = nextQuantity - currentQuantity;
      if (delta < 0 && features?.hasNegativeStock !== true && nextQuantity < 0) {
        return { error: "El stock de la sucursal no puede quedar negativo." };
      }

      await tx.branchProductStock.upsert({
        where: { branchId_productId: { branchId: branchResult.branchId, productId: product.id } },
        update: { quantity: nextQuantity },
        create: { branchId: branchResult.branchId, productId: product.id, quantity: nextQuantity },
      });
      await tx.product.update({
        where: { id: product.id, businessId: actor.businessId },
        data: { amount: { increment: delta }, last_update: new Date() },
      });
      if (delta !== 0) {
        await tx.stockMovement.create({
          data: {
            type: MovementType.ADJUSTMENT,
            quantity: delta,
            productId: product.id,
            businessId: actor.businessId,
            branchId: branchResult.branchId,
            reason: `Ajuste de stock en ${branchResult.branchName}`,
          },
        });
      }
      return { quantity: nextQuantity, businessTotal: product.amount + delta };
    });

    if ("error" in result) return { success: false, error: result.error };
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true, data: result };
  } catch (error) {
    console.error("Error adjusting branch product stock:", error);
    return { success: false, error: "No se pudo ajustar el stock de la sucursal." };
  }
};

export const setActiveBranchAction = async (branchValue: string): Promise<SetActiveBranchResult> => {
  const session = await auth();
  const user = session?.user;
  const businessId = user?.businessId;
  const userId = user?.id;
  if (!businessId || !userId || user.role !== "ADMIN") return { success: false, error: "No autorizado" };
  if (typeof branchValue !== "string" || !branchValue.trim()) {
    return { success: false, error: "Selecciona una sucursal válida." };
  }

  try {
    const result = await db.$transaction(async (tx) => {
      await lockBusinessBranchOperations(tx, businessId);

      const persistedUser = await tx.user.findFirst({
        where: { id: userId, businessId },
        select: { role: true },
      });
      if (persistedUser?.role !== "ADMIN") {
        return { success: false as const, error: "No autorizado" };
      }

      const features = await tx.businessFeatures.findUnique({
        where: { businessId },
        select: { hasBranches: true },
      });
      if (features?.hasBranches !== true) {
        return { success: false as const, error: "Las sucursales no están habilitadas para este negocio." };
      }

      let branchId: string | null = null;
      if (branchValue !== ALL_BRANCHES_VALUE) {
        const branch = await tx.branch.findFirst({
          where: { id: branchValue, businessId, isActive: true },
          select: { id: true },
        });
        if (!branch) {
          return { success: false as const, error: "La sucursal no existe, está inactiva o no pertenece a este negocio." };
        }
        branchId = branch.id;
      }

      const activeSession = await tx.cashboxSession.findFirst({
        where: { userId, businessId, status: "OPEN" },
        select: { branchId: true, cashbox: { select: { branchId: true, name: true } } },
      });
      const sessionBranchId = activeSession?.branchId ?? activeSession?.cashbox.branchId ?? null;
      if (activeSession && sessionBranchId !== branchId) {
        return {
          success: false as const,
          error: `Cierra la caja ${activeSession.cashbox.name} antes de cambiar la sucursal activa.`,
        };
      }

      await tx.user.update({
        where: { id: userId },
        data: { selectedBranchId: branchId },
      });
      return { success: true as const };
    });

    if (!result.success) return result;
    return { success: true, data: await getBranchContextForSession(user) };
  } catch (error) {
    console.error("Error changing active branch:", error);
    return { success: false, error: "No se pudo cambiar la sucursal activa." };
  }
};
