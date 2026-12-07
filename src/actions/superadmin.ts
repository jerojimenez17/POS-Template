"use server";

import { db } from "@/lib/db";
import { UserRole, Plan, ProductStockMode } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { auth } from "@/lib/auth";
import { fail } from "@/lib/action-result";
import { z } from "zod";
import { lockBusinessBranchOperations } from "@/lib/server/branch-operation-lock";

const updateBusinessFeaturesSchema = z.object({
  businessId: z.string().trim().min(1),
  plan: z.nativeEnum(Plan),
  hasAfipBilling: z.boolean(),
  hasPublicCatalog: z.boolean(),
  hasClientLedger: z.boolean(),
  hasMultiCashbox: z.boolean(),
  hasSupplierFilter: z.boolean(),
  hasBudget: z.boolean(),
  hasNegativeStock: z.boolean(),
  hasBranches: z.boolean().optional(),
  maxUsers: z.number().int().positive(),
  maxProducts: z.number().int().positive(),
});

type UpdateBusinessFeaturesInput = z.infer<typeof updateBusinessFeaturesSchema>;

export const promoteToAdmin = async (userId: string, businessName: string, slug: string) => {
  try {
    // Check if slug exists
    const existingBusiness = await db.business.findUnique({
      where: { slug },
    });

    if (existingBusiness) {
      return { error: "Business slug already exists." };
    }

    // Transaction to create business and update user
    await db.$transaction(async (tx) => {
      // Create Business
      const business = await tx.business.create({
        data: {
          name: businessName,
          slug: slug,
          userId: userId, // Set owner
        },
      });

      // Update User
      await tx.user.update({
        where: { id: userId },
        data: {
          role: UserRole.ADMIN,
          businessId: business.id,
        },
      });
    });

    revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    return { success: "User promoted and business created." };
  } catch (error) {
    console.error("Promote Error:", error);
    return fail("Failed to promote user.");
  }
};

export const getAllBusinesses = async () => {
    const session = await auth();

    if (session?.user.role !== UserRole.SUPER_ADMIN) {
        return { error: "No autorizado" };
    }

    try {
        const businesses = await db.business.findMany({
            include: {
                users: true,
                _count: {
                    select: {
                        users: true,
                        products: true,
                        orders: true,
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        return { success: businesses };
    } catch (error) {
        console.error("Error fetching businesses:", error);
        return fail("Error al obtener negocios");
    }
};

export const deleteBusiness = async (businessId: string) => {
    const session = await auth();

    if (session?.user.role !== UserRole.SUPER_ADMIN) {
        return { error: "No autorizado" };
    }

    try {
        await db.business.delete({
            where: {
                id: businessId
            }
        });
        
        revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
        return { success: "Negocio eliminado" };
    } catch (error) {
        console.error("Error deleting business:", error);
        return fail("Error al eliminar negocio");
    }
};

export const updateBusinessFeaturesAction = async (payload: UpdateBusinessFeaturesInput) => {
  const session = await auth();

  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return { success: false, error: "No autorizado" };
  }

  const validatedPayload = updateBusinessFeaturesSchema.safeParse(payload);
  if (!validatedPayload.success) return { success: false, error: "Datos de características inválidos" };
  const input = validatedPayload.data;

  try {
    await db.$transaction(async (tx) => {
      await lockBusinessBranchOperations(tx, input.businessId);

      const business = await tx.business.findUnique({
        where: { id: input.businessId },
      });

      if (!business) {
        throw new Error("Negocio no encontrado");
      }

      const existingFeatures = input.hasBranches === undefined || input.hasBranches === false
        ? await tx.businessFeatures.findUnique({ where: { businessId: input.businessId } })
        : null;
      const hasBranches = input.hasBranches ?? existingFeatures?.hasBranches ?? false;

      if (existingFeatures?.hasBranches === true && !hasBranches) {
        const openSessions = await tx.cashboxSession.findMany({
          where: {
            businessId: input.businessId,
            status: "OPEN",
            OR: [
              { branchId: { not: null } },
              { cashbox: { branchId: { not: null } } },
            ],
          },
          select: {
            id: true,
            startTime: true,
            user: { select: { name: true, email: true } },
            branch: { select: { name: true } },
            cashbox: { select: { name: true, branch: { select: { name: true } } } },
          },
          orderBy: { startTime: "asc" },
        });
        if (openSessions.length > 0) {
          const details = openSessions.map((item) => {
            const branchName = item.branch?.name ?? item.cashbox.branch?.name ?? "Sucursal";
            const cashierName = item.user.name ?? item.user.email ?? "Vendedor";
            return `${branchName} / ${item.cashbox.name} (${cashierName}, ${item.startTime.toLocaleString("es-AR")})`;
          }).join("; ");
          throw new Error(`Cierra las cajas de sucursal abiertas antes de desactivar Sucursales: ${details}.`);
        }

        const branchStockProductCount = await tx.product.count({
          where: { businessId: input.businessId, stockMode: ProductStockMode.BY_BRANCH },
        });
        if (branchStockProductCount > 0) {
          throw new Error(
            `No se puede desactivar Sucursales mientras ${branchStockProductCount} producto(s) mantengan stock por sucursal. Consolida esos productos a stock compartido y reintenta.`,
          );
        }
      }

      await tx.businessFeatures.upsert({
        where: { businessId: input.businessId },
        update: {
          plan: input.plan,
          hasAfipBilling: input.hasAfipBilling,
          hasPublicCatalog: input.hasPublicCatalog,
          hasClientLedger: input.hasClientLedger,
          hasMultiCashbox: input.hasMultiCashbox,
          hasSupplierFilter: input.hasSupplierFilter,
          hasBudget: input.hasBudget,
          hasNegativeStock: input.hasNegativeStock,
          hasBranches,
          maxUsers: input.maxUsers,
          maxProducts: input.maxProducts,
        },
        create: {
          businessId: input.businessId,
          plan: input.plan,
          hasAfipBilling: input.hasAfipBilling,
          hasPublicCatalog: input.hasPublicCatalog,
          hasClientLedger: input.hasClientLedger,
          hasMultiCashbox: input.hasMultiCashbox,
          hasSupplierFilter: input.hasSupplierFilter,
          hasBudget: input.hasBudget,
          hasNegativeStock: input.hasNegativeStock,
          hasBranches,
          maxUsers: input.maxUsers,
          maxProducts: input.maxProducts,
        },
      });
    });

    try {
      revalidateTag(CACHE_TAGS.SUPERADMIN, "max");
    } catch {
      // Ignore static generation store missing in test environments
    }
    return { success: true };
  } catch (error) {
    const err = error as Error;
    console.error("Error updating business features:", error);
    return fail(err.message || "Error al actualizar características del negocio");
  }
};

