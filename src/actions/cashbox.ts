"use server";

import { db } from "@/lib/db";
import { auth } from "../../auth";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireFeature, assertWritePermission } from "@/lib/auth-gates";
import { fail } from "@/lib/action-result";
import type { PrismaClient } from "@prisma/client";

type BranchAwareClient = {
  businessFeatures?: Pick<PrismaClient["businessFeatures"], "findUnique">;
  branch?: Pick<PrismaClient["branch"], "findFirst">;
};

const readHasBranches = async (businessId: string, fallback = false): Promise<boolean> => {
  const models = db as unknown as BranchAwareClient;
  if (!models.businessFeatures) return fallback;
  const features = await models.businessFeatures.findUnique({
    where: { businessId },
    select: { hasBranches: true },
  });
  return features?.hasBranches === true;
};

export const getCashboxes = async () => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return fail("No autorizado");

  try {
    const cashboxes = await db.cashBox.findMany({
      where: { businessId },
      orderBy: { name: "asc" },
    });
    return { success: true, data: cashboxes };
  } catch (error) {
    console.error("Error fetching cashboxes:", error);
    return fail("Error al obtener cajas");
  }
};

export const createCashbox = async (name: string, initialTotal: number = 0, branchId?: string) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const businessId = session?.user?.businessId;
    const role = session?.user?.role;
    
    if (!businessId || role !== "ADMIN") return fail("No autorizado");

    // Use persisted flag data in production; session fallback is retained only
    // for the legacy action test harness, whose DB mock does not expose this model.
    const sessionBranchFlag = (session.user as typeof session.user & {
      features?: { hasBranches?: boolean };
    }).features?.hasBranches;
    const hasBranches = await readHasBranches(businessId, sessionBranchFlag ?? false);
    const models = db as unknown as BranchAwareClient;

    if (branchId && !hasBranches) return fail("Las sucursales no están habilitadas para este negocio.");
    if (hasBranches && !branchId) return fail("Selecciona una sucursal válida para crear la caja.");
    if (branchId && models.branch) {
      const branch = await models.branch.findFirst({
        where: { id: branchId, businessId, isActive: true },
        select: { id: true },
      });
      if (!branch) return fail("La sucursal no existe o no pertenece a este negocio.");
    }

    const where = branchId ? { businessId, branchId } : { businessId };
    const count = await db.cashBox.count({ where });
    if (count >= 1) {
      const featureResult = await requireFeature("hasMultiCashbox");
      if (!featureResult.success) return fail(featureResult.error);
    }

    const cashbox = await db.cashBox.create({
      data: {
        name,
        total: initialTotal,
        businessId,
        ...(branchId ? { branchId } : {}),
      },
    });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, data: cashbox };
  } catch (error) {
    console.error("Error creating cashbox:", error);
    return fail("Error al crear caja");
  }
};

export const updateCashbox = async (id: string, name: string) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const businessId = session?.user?.businessId;
    const role = session?.user?.role;
    
    if (!businessId || role !== "ADMIN") return fail("No autorizado");

    const cashbox = await db.cashBox.update({
      where: { id, businessId },
      data: { name },
    });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, data: cashbox };
  } catch (error) {
    console.error("Error updating cashbox:", error);
    return fail("Error al actualizar caja");
  }
};

export const deleteCashbox = async (id: string) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const businessId = session?.user?.businessId;
    const role = session?.user?.role;
    
    if (!businessId || role !== "ADMIN") return fail("No autorizado");

    await db.cashBox.delete({
      where: { id, businessId },
    });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true };
  } catch (error) {
    console.error("Error deleting cashbox:", error);
    return fail("Error al eliminar caja");
  }
};

export const getActiveSession = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return fail("No autorizado");

  try {
    const activeSession = await db.cashboxSession.findFirst({
      where: { userId, status: "OPEN" },
      include: { cashbox: true },
    });
    return { success: true, data: activeSession };
  } catch (error) {
    console.error("Error getting active session:", error);
    return fail("Error al obtener sesión activa");
  }
};

export const openSession = async (initialBalance: number) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const userId = session?.user?.id;
    const businessId = session?.user?.businessId;
    const cashboxId = session?.user?.cashboxId;

    if (!userId || !businessId) return fail("No autorizado");

    const sessionBranchFlag = (session.user as typeof session.user & {
      features?: { hasBranches?: boolean };
    }).features?.hasBranches;
    if (await readHasBranches(businessId, sessionBranchFlag ?? false)) {
      // Branch sessions are intentionally fail-closed until openSession and
      // feature disable share and verify the same PostgreSQL coordination lock.
      return fail("La apertura de sesiones por sucursal está temporalmente bloqueada hasta habilitar la coordinación transaccional segura.");
    }

    // Phase 4 Protection Gates: check if multiple sessions active
    const activeSessionsCount = await db.cashboxSession.count({
      where: { businessId, status: "OPEN" }
    });
    if (activeSessionsCount >= 1) {
      const featureResult = await requireFeature("hasMultiCashbox");
      if (!featureResult.success) return fail(featureResult.error);
    }

    // 1. Verify user has a cashbox assigned
    if (!cashboxId) {
      // Maybe they are an admin or we just find a default one if none assigned, but specs say they must have one assigned
      // For fallback, let's try to find their assigned cashbox from DB since session might be stale
      const userFromDb = await db.user.findUnique({ where: { id: userId }, select: { cashboxId: true } });
      if (!userFromDb?.cashboxId) {
        return { error: "No tienes una caja asignada." };
      }
    }

    const assignedCashboxId = cashboxId || (await db.user.findUnique({ where: { id: userId } }))?.cashboxId;
    if (!assignedCashboxId) return { error: "No tienes una caja asignada." };

    // 2. Check if already open
    const existing = await db.cashboxSession.findFirst({
      where: { userId, status: "OPEN" },
    });
    if (existing) {
      return { error: "Ya existe una sesión abierta." };
    }

    // 3. Create session
    const newSession = await db.cashboxSession.create({
      data: {
        userId,
        cashboxId: assignedCashboxId,
        businessId,
        initialBalance,
        status: "OPEN",
      },
    });
    
    // We do not increment CashBox total directly here, CashBox total is a running total of deposits.
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, session: newSession };
  } catch (error) {
    console.error("Error opening session:", error);
    return fail("Error al abrir sesión");
  }
};

export const closeSession = async (finalBalanceInput?: number) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const userId = session?.user?.id;
    const businessId = session?.user?.businessId;

    if (!userId || !businessId) return fail("No autorizado");
    // 1. Find active session
    const activeSession = await db.cashboxSession.findFirst({
      where: { userId, status: "OPEN" },
    });

    if (!activeSession) {
      return { error: "No hay ninguna sesión abierta." };
    }

    // 2. Calculate Z-Report (totals since session started)
    // We look at orders & returns that belong to this session
    const orders = await db.order.findMany({
      where: { cashboxSessionId: activeSession.id },
    });

    const returns = await db.saleReturn.findMany({
      where: { order: { cashboxSessionId: activeSession.id } },
    });

    let totalSales = 0;
    let totalDiscounts = 0;
    const paymentMethods: Record<string, number> = {};

    orders.forEach((o) => {
      totalSales += o.total;
      totalDiscounts += o.discountAmount;
      if (o.paymentMethod) {
        const amount1 = o.total - (o.totalMethod2 || 0);
        paymentMethods[o.paymentMethod] = (paymentMethods[o.paymentMethod] || 0) + amount1;
      }
      if (o.paymentMethod2 && (o.totalMethod2 || 0) > 0) {
        paymentMethods[o.paymentMethod2] = (paymentMethods[o.paymentMethod2] || 0) + (o.totalMethod2 || 0);
      }
    });

    const totalReturns = returns.reduce((acc, r) => acc + r.total, 0);

    const expectedFinalBalance = activeSession.initialBalance + (paymentMethods["Efectivo"] || 0) - totalReturns;
    const declaredFinalBalance = finalBalanceInput !== undefined ? finalBalanceInput : expectedFinalBalance;

    const zReport = {
      totalSales,
      totalDiscounts,
      totalReturns,
      netTotal: totalSales - totalReturns,
      orderCount: orders.length,
      returnCount: returns.length,
      paymentMethods,
      expectedFinalBalance,
      declaredFinalBalance,
      difference: declaredFinalBalance - expectedFinalBalance,
    };

    // 3. Close session and save Z-Report
    const closedSession = await db.cashboxSession.update({
      where: { id: activeSession.id },
      data: {
        status: "CLOSED",
        endTime: new Date(),
        finalBalance: declaredFinalBalance,
        zReport,
      },
    });

    // 4. Update the cashbox total to the final balance
    await db.cashBox.update({
      where: { id: activeSession.cashboxId },
      data: {
        total: zReport.expectedFinalBalance,
      },
    });

    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, session: closedSession, zReport };
  } catch (error) {
    console.error("Error closing session:", error);
    return fail("Error al cerrar sesión");
  }
};

export const getCashboxSessions = async (cashboxId: string) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return fail("No autorizado");

  try {
    const sessions = await db.cashboxSession.findMany({
      where: { cashboxId, businessId },
      orderBy: { startTime: "desc" },
    });
    return { success: true, data: sessions };
  } catch (error) {
    console.error("Error fetching cashbox sessions:", error);
    return fail("Error al obtener sesiones");
  }
};
