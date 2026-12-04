"use server";

import { revalidateTag } from "next/cache";
import { auth } from "../../auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { fail } from "@/lib/action-result";
import { assertWritePermission } from "@/lib/auth-gates";
import { CACHE_TAGS } from "@/lib/cache-tags";

type ApiCashBox = {
  id: string;
  name: string;
  total: string;
  updated_at: string;
};

type ApiCashSession = {
  id: string;
  cashbox_id: string;
  user_id: string;
  business_id: string;
  status: "OPEN" | "CLOSED";
  start_time: string;
  end_time: string | null;
  initial_balance: string;
  final_balance: string | null;
  z_report: Record<string, unknown> | null;
};

type ApiZReport = {
  session_id: string;
  total_sales: string;
  total_discounts: string;
  total_returns: string;
  net_total: string;
  order_count: number;
  return_count: number;
  payment_methods: Record<string, string>;
  expected_final_balance: string;
  declared_final_balance: string;
  difference: string;
};

export type CashBoxRecord = {
  id: string;
  name: string;
  total: number;
  businessId: string;
  updatedAt: Date;
};

export type CashboxSessionRecord = {
  id: string;
  cashboxId: string;
  userId: string;
  businessId: string;
  startTime: Date;
  endTime: Date | null;
  initialBalance: number;
  finalBalance: number | null;
  status: "OPEN" | "CLOSED";
  zReport: Record<string, unknown> | null;
  cashbox?: CashBoxRecord | null;
};

function mapCashbox(cashbox: ApiCashBox, businessId: string): CashBoxRecord {
  return {
    id: cashbox.id,
    name: cashbox.name,
    total: Number(cashbox.total),
    businessId,
    updatedAt: new Date(cashbox.updated_at),
  };
}

function mapSession(
  session: ApiCashSession,
  cashbox?: CashBoxRecord,
): CashboxSessionRecord {
  return {
    id: session.id,
    cashboxId: session.cashbox_id,
    userId: session.user_id,
    businessId: session.business_id,
    startTime: new Date(session.start_time),
    endTime: session.end_time ? new Date(session.end_time) : null,
    initialBalance: Number(session.initial_balance),
    finalBalance:
      session.final_balance === null ? null : Number(session.final_balance),
    status: session.status,
    zReport: session.z_report,
    cashbox: cashbox ?? null,
  };
}

function mapZReport(report: ApiZReport) {
  return {
    totalSales: Number(report.total_sales),
    totalDiscounts: Number(report.total_discounts),
    totalReturns: Number(report.total_returns),
    netTotal: Number(report.net_total),
    orderCount: report.order_count,
    returnCount: report.return_count,
    paymentMethods: Object.fromEntries(
      Object.entries(report.payment_methods).map(([key, value]) => [
        key,
        Number(value),
      ]),
    ),
    expectedFinalBalance: Number(report.expected_final_balance),
    declaredFinalBalance: Number(report.declared_final_balance),
    difference: Number(report.difference),
  };
}

export const getCashboxes = async () => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return fail("No autorizado");

  try {
    const cashboxes = await apiFetch<ApiCashBox[]>("/cashboxes");
    return {
      success: true,
      data: cashboxes.map((cashbox) => mapCashbox(cashbox, businessId)),
    };
  } catch (error) {
    console.error("Error fetching cashboxes:", error);
    return fail(apiErrorMessage(error, "Error al obtener cajas"));
  }
};

export const createCashbox = async (name: string, initialTotal: number = 0) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const businessId = session?.user?.businessId;
    const role = session?.user?.role;

    if (!businessId || role !== "ADMIN") return fail("No autorizado");

    const cashbox = await apiFetch<ApiCashBox>("/cashboxes", {
      method: "POST",
      json: { name, initial_total: initialTotal },
    });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, data: mapCashbox(cashbox, businessId) };
  } catch (error) {
    console.error("Error creating cashbox:", error);
    return fail(apiErrorMessage(error, "Error al crear caja"));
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

    const cashbox = await apiFetch<ApiCashBox>(`/cashboxes/${id}`, {
      method: "PATCH",
      json: { name },
    });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, data: mapCashbox(cashbox, businessId) };
  } catch (error) {
    console.error("Error updating cashbox:", error);
    return fail(apiErrorMessage(error, "Error al actualizar caja"));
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

    await apiFetch<void>(`/cashboxes/${id}`, { method: "DELETE" });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true };
  } catch (error) {
    console.error("Error deleting cashbox:", error);
    return fail(apiErrorMessage(error, "Error al eliminar caja"));
  }
};

export const getActiveSession = async () => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return fail("No autorizado");

  try {
    let active: ApiCashSession;
    try {
      active = await apiFetch<ApiCashSession>("/cash-sessions/active");
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        (error as { status?: number }).status === 404
      ) {
        return { success: true, data: null };
      }
      throw error;
    }

    let cashbox: CashBoxRecord | undefined;
    try {
      const cashboxes = await apiFetch<ApiCashBox[]>("/cashboxes");
      const match = cashboxes.find((item) => item.id === active.cashbox_id);
      if (match) cashbox = mapCashbox(match, businessId);
    } catch {
      // The session is still usable without the relation.
    }

    return { success: true, data: mapSession(active, cashbox) };
  } catch (error) {
    console.error("Error getting active session:", error);
    return fail(apiErrorMessage(error, "Error al obtener sesión activa"));
  }
};

export const openSession = async (initialBalance: number, cashboxId?: string) => {
  try {
    const permissionResult = await assertWritePermission();
    if (!permissionResult.success) return fail(permissionResult.error);

    const session = await auth();
    const userId = session?.user?.id;
    const businessId = session?.user?.businessId;

    if (!userId || !businessId) return fail("No autorizado");

    const newSession = await apiFetch<ApiCashSession>("/cash-sessions", {
      method: "POST",
      json: { initial_balance: initialBalance, ...(cashboxId ? { cashbox_id: cashboxId } : {}) },
    });
    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, session: mapSession(newSession) };
  } catch (error) {
    console.error("Error opening session:", error);
    return { error: apiErrorMessage(error, "Error al abrir sesión") };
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

    const active = await getActiveSession();
    if (!active.success || !active.data) {
      return { error: "No hay ninguna sesión abierta." };
    }

    const report = await apiFetch<ApiZReport>(
      `/cash-sessions/${active.data.id}/close`,
      {
        method: "POST",
        json: { final_balance: finalBalanceInput },
      },
    );
    const zReport = mapZReport(report);
    const closedSession: CashboxSessionRecord = {
      ...active.data,
      status: "CLOSED",
      endTime: new Date(),
      finalBalance: zReport.declaredFinalBalance,
      zReport: zReport as unknown as Record<string, unknown>,
    };

    revalidateTag(CACHE_TAGS.CASHBOX, "max");
    return { success: true, session: closedSession, zReport };
  } catch (error) {
    console.error("Error closing session:", error);
    return { error: apiErrorMessage(error, "Error al cerrar sesión") };
  }
};

export const getCashboxSessions = async (cashboxId: string) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return fail("No autorizado");

  try {
    const sessions = await apiFetch<ApiCashSession[]>(
      `/cashboxes/${cashboxId}/sessions`,
    );
    return { success: true, data: sessions.map((item) => mapSession(item)) };
  } catch (error) {
    console.error("Error fetching cashbox sessions:", error);
    return fail(apiErrorMessage(error, "Error al obtener sesiones"));
  }
};
