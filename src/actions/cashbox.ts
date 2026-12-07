"use server";

import { db } from "@/lib/db";
import { auth } from "../../auth";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireFeature, assertWritePermission, type AuthenticatedUserContext } from "@/lib/auth-gates";
import { fail } from "@/lib/action-result";
import type { CashboxSession as PrismaCashboxSession, PrismaClient } from "@prisma/client";
import type { ErrorCode } from "@/lib/action-result";
import { lockBusinessBranchOperations } from "@/lib/server/branch-operation-lock";
import { resolveBranchScope } from "@/lib/server/branch-context";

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
  const userId = session?.user?.id;
  if (!businessId || !userId) return fail("No autorizado");

  try {
    const branchScope = await resolveBranchScope({ userId, businessId, role: session.user.role });
    if (branchScope.featureEnabled && branchScope.scope === "unassigned") {
      return { success: true, data: [] };
    }
    const cashboxes = await db.cashBox.findMany({
      where: {
        businessId,
        ...(branchScope.featureEnabled && branchScope.scope === "branch"
          ? { branchId: branchScope.branchId }
          : {}),
      },
      include: { branch: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
    });
    return { success: true, data: cashboxes };
  } catch (error) {
    console.error("Error fetching cashboxes:", error);
    return fail("Error al obtener cajas");
  }
};

export const createCashbox = async (name: string, initialTotal: number = 0) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const businessId = session?.user?.businessId;
    const role = session?.user?.role;
    const userId = session?.user?.id;
    
    if (!businessId || !userId || role !== "ADMIN") return fail("No autorizado");

    const branchScope = await resolveBranchScope({ userId, businessId, role });
    const branchId = branchScope.featureEnabled && branchScope.scope === "branch"
      ? branchScope.branchId
      : null;
    if (branchScope.featureEnabled && !branchId) {
      return fail("Selecciona una sucursal activa antes de crear la caja.");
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
        branchId,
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
    const userId = session?.user?.id;
    
    if (!businessId || !userId || role !== "ADMIN") return fail("No autorizado");

    const branchScope = await resolveBranchScope({ userId, businessId, role });
    if (branchScope.featureEnabled && branchScope.scope !== "branch") {
      return fail("Selecciona una sucursal para modificar una caja.");
    }

    const cashbox = await db.cashBox.update({
      where: {
        id,
        businessId,
        ...(branchScope.featureEnabled ? { branchId: branchScope.branchId } : {}),
      },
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
    const userId = session?.user?.id;
    
    if (!businessId || !userId || role !== "ADMIN") return fail("No autorizado");

    const branchScope = await resolveBranchScope({ userId, businessId, role });
    if (branchScope.featureEnabled && branchScope.scope !== "branch") {
      return fail("Selecciona una sucursal para eliminar una caja.");
    }

    await db.cashBox.delete({
      where: {
        id,
        businessId,
        ...(branchScope.featureEnabled ? { branchId: branchScope.branchId } : {}),
      },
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

type OpenSessionResult =
  | { success: true; session: PrismaCashboxSession }
  | { success: false; error: string; code?: ErrorCode };

const openSessionFailure = (error: string, code?: ErrorCode): OpenSessionResult => ({
  success: false,
  error,
  ...(code ? { code } : {}),
});

const openBranchCashboxSession = async (input: {
  userId: string;
  businessId: string;
  role: string;
  initialBalance: number;
}): Promise<OpenSessionResult> => {
  const result = await db.$transaction(async (tx) => {
    await lockBusinessBranchOperations(tx, input.businessId);

    const features = await tx.businessFeatures.findUnique({
      where: { businessId: input.businessId },
      select: { hasBranches: true, hasMultiCashbox: true },
    });
    if (features?.hasBranches !== true) {
      return { success: false as const, error: "Las sucursales dejaron de estar habilitadas. Actualiza la página e intenta nuevamente." };
    }

    if (input.role !== "ADMIN" && input.role !== "USER") {
      return { success: false as const, error: "No autorizado para abrir una caja de sucursal." };
    }

    const user = await tx.user.findFirst({
      where: { id: input.userId, businessId: input.businessId },
      select: {
        id: true,
        role: true,
        branchId: true,
        selectedBranchId: true,
        cashboxId: true,
        branch: { select: { id: true, name: true, businessId: true, isActive: true } },
        selectedBranch: { select: { id: true, name: true, businessId: true, isActive: true } },
      },
    });
    if (!user || user.role !== input.role) {
      return { success: false as const, error: "La cuenta cambió. Vuelve a iniciar sesión e intenta otra vez." };
    }

    const branch = input.role === "USER" ? user.branch : user.selectedBranch;
    const branchId = input.role === "USER" ? user.branchId : user.selectedBranchId;
    if (!branchId || !branch || !branch.isActive || branch.businessId !== input.businessId) {
      return {
        success: false as const,
        error: input.role === "ADMIN"
          ? "Selecciona una sucursal activa antes de abrir la caja."
          : "El vendedor no tiene una sucursal activa asignada.",
      };
    }

    const existingSession = await tx.cashboxSession.findFirst({
      where: { userId: input.userId, businessId: input.businessId, status: "OPEN" },
      select: { id: true },
    });
    if (existingSession) {
      return { success: false as const, error: "Ya existe una sesión abierta para este usuario." };
    }

    const branchSessionCount = await tx.cashboxSession.count({
      where: { businessId: input.businessId, branchId, status: "OPEN" },
    });
    if (branchSessionCount > 0 && !features.hasMultiCashbox) {
      return { success: false as const, error: "Ya hay una caja abierta en esta sucursal. Habilita múltiples cajas para abrir otra." };
    }

    const assignedCashbox = user.cashboxId
      ? await tx.cashBox.findFirst({
          where: { id: user.cashboxId, businessId: input.businessId, branchId },
        })
      : null;
    const cashbox = assignedCashbox ?? await tx.cashBox.findFirst({
      where: { businessId: input.businessId, branchId },
      orderBy: { name: "asc" },
    });
    if (!cashbox) {
      return { success: false as const, error: `No hay una caja configurada para ${branch.name}.` };
    }

    const newSession = await tx.cashboxSession.create({
      data: {
        userId: input.userId,
        cashboxId: cashbox.id,
        businessId: input.businessId,
        branchId,
        initialBalance: input.initialBalance,
        status: "OPEN",
      },
    });
    return { success: true as const, session: newSession };
  }, { maxWait: 10000, timeout: 30000 });

  if (!result.success) return openSessionFailure(result.error);
  revalidateTag(CACHE_TAGS.CASHBOX, "max");
  return { success: true, session: result.session };
};

export const openSession = async (initialBalance: number): Promise<OpenSessionResult> => {
  try {
    const session = await auth();
    if (!session?.user?.id) return openSessionFailure("No autorizado");

    const permissionResult = await assertWritePermission(session.user as AuthenticatedUserContext);
    if (!permissionResult.success) return openSessionFailure(permissionResult.error, permissionResult.code);

    const userId = session.user.id;
    const businessId = session.user.businessId;
    const cashboxId = session.user.cashboxId;

    if (!userId || !businessId) return openSessionFailure("No autorizado");

    const sessionBranchFlag = (session.user as typeof session.user & {
      features?: { hasBranches?: boolean };
    }).features?.hasBranches;
    if (await readHasBranches(businessId, sessionBranchFlag ?? false)) {
      return openBranchCashboxSession({
        userId,
        businessId,
        role: session.user.role,
        initialBalance,
      });
    }

    // Phase 4 Protection Gates: check if multiple sessions active
    const activeSessionsCount = await db.cashboxSession.count({
      where: { businessId, status: "OPEN" }
    });
    if (activeSessionsCount >= 1) {
      const featureResult = await requireFeature("hasMultiCashbox");
      if (!featureResult.success) return openSessionFailure(featureResult.error, featureResult.code);
    }

    // 1. Verify user has a cashbox assigned
    if (!cashboxId) {
      // Maybe they are an admin or we just find a default one if none assigned, but specs say they must have one assigned
      // For fallback, let's try to find their assigned cashbox from DB since session might be stale
      const userFromDb = await db.user.findUnique({ where: { id: userId }, select: { cashboxId: true } });
      if (!userFromDb?.cashboxId) {
        return openSessionFailure("No tienes una caja asignada.");
      }
    }

    const assignedCashboxId = cashboxId || (await db.user.findUnique({ where: { id: userId } }))?.cashboxId;
    if (!assignedCashboxId) return openSessionFailure("No tienes una caja asignada.");

    // 2. Check if already open
    const existing = await db.cashboxSession.findFirst({
      where: { userId, status: "OPEN" },
    });
    if (existing) {
      return openSessionFailure("Ya existe una sesión abierta.");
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
    return openSessionFailure("Error al abrir sesión");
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
  const userId = session?.user?.id;
  if (!businessId || !userId) return fail("No autorizado");

  try {
    const branchScope = await resolveBranchScope({ userId, businessId, role: session.user.role });
    if (branchScope.featureEnabled && branchScope.scope === "unassigned") return fail("No tienes una sucursal asignada.");
    const sessions = await db.cashboxSession.findMany({
      where: {
        cashboxId,
        businessId,
        ...(branchScope.featureEnabled && branchScope.scope === "branch"
          ? { branchId: branchScope.branchId }
          : {}),
      },
      orderBy: { startTime: "desc" },
    });
    return { success: true, data: sessions };
  } catch (error) {
    console.error("Error fetching cashbox sessions:", error);
    return fail("Error al obtener sesiones");
  }
};
