"use server";

import * as z from "zod";
import type { UserRole } from "@/lib/roles";
import { auth } from "../../../auth";
import { BusinessUserSchema } from "@/schemas";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

type ApiUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  status: string;
  business_id: string;
  cashbox_id: string | null;
};

type ApiPage<T> = {
  data: T[];
  page: { next_cursor: string | null; has_more: boolean; limit: number };
};

function mapUser(user: ApiUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    status: user.status,
    cashboxId: user.cashbox_id,
  };
}

export const getBusinessUsers = async () => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  try {
    const users: ApiUser[] = [];
    let cursor: string | null = null;
    do {
      const query = new URLSearchParams({ limit: "100" });
      if (cursor) query.set("cursor", cursor);
      const page = await apiFetch<ApiPage<ApiUser>>(`/users?${query.toString()}`);
      users.push(...page.data);
      cursor = page.page.next_cursor;
      if (!page.page.has_more) break;
    } while (cursor);

    return { success: "Usuarios obtenidos", data: users.map(mapUser) };
  } catch (error) {
    console.error("Error fetching users:", error);
    return { error: apiErrorMessage(error, "Error interno del servidor") };
  }
};

export const createBusinessUser = async (
  values: z.infer<typeof BusinessUserSchema>,
) => {
  const session = await auth();
  if (
    !session?.user?.businessId ||
    session.user.role === "USER"
  ) {
    return { error: "No autorizado" };
  }
  const validateFields = BusinessUserSchema.safeParse(values);
  if (!validateFields.success) return { error: "Datos invÃ¡lidos" };

  const { name, email, password, role, cashboxId } = validateFields.data;
  if (!password) return { error: "La contraseÃ±a es obligatoria" };

  try {
    const user = await apiFetch<ApiUser>("/users", {
      method: "POST",
      json: { name, email, password, role },
    });
    if (cashboxId) {
      await apiFetch(`/users/${encodeURIComponent(user.id)}/cashbox`, {
        method: "PATCH",
        json: { cashbox_id: cashboxId },
      });
    }
    return {
      success: "Vendedor creado con Ã©xito!",
      data: mapUser({ ...user, cashbox_id: cashboxId || null }),
    };
  } catch (error) {
    console.error("Error creating user:", error);
    return { error: apiErrorMessage(error, "No se pudo crear el vendedor") };
  }
};

export const updateBusinessUser = async (
  id: string,
  values: z.infer<typeof BusinessUserSchema>,
) => {
  const session = await auth();
  if (
    !session?.user?.businessId ||
    session.user.role === "USER"
  ) {
    return { error: "No autorizado" };
  }
  const validateFields = BusinessUserSchema.safeParse(values);
  if (!validateFields.success) return { error: "Datos invÃ¡lidos" };

  const { name, email, password, role, cashboxId } = validateFields.data;

  try {
    let user = await apiFetch<ApiUser>(`/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      json: { name, email },
    });
    if (role !== user.role) {
      user = await apiFetch<ApiUser>(`/users/${encodeURIComponent(id)}/role`, {
        method: "PATCH",
        json: { role },
      });
    }
    await apiFetch(`/users/${encodeURIComponent(id)}/cashbox`, {
      method: "PATCH",
      json: { cashbox_id: cashboxId || null },
    });
    if (password) {
      await apiFetch(`/users/${encodeURIComponent(id)}/reset-password`, {
        method: "POST",
        json: { new_password: password },
      });
    }
    return {
      success: "Usuario actualizado",
      data: mapUser({ ...user, cashbox_id: cashboxId || null }),
    };
  } catch (error) {
    console.error("Error updating user:", error);
    return { error: apiErrorMessage(error, "No se pudo actualizar el usuario") };
  }
};

export const deleteBusinessUser = async (id: string) => {
  const session = await auth();
  if (
    !session?.user?.businessId ||
    session.user.role === "USER"
  ) {
    return { error: "No autorizado" };
  }
  if (id === session.user.id) {
    return { error: "No puedes eliminarte a ti mismo" };
  }

  try {
    await apiFetch<void>(`/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return { success: "Usuario eliminado" };
  } catch (error) {
    console.error("Error deleting user:", error);
    return { error: apiErrorMessage(error, "No se pudo eliminar el usuario") };
  }
};
