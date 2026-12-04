"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { SaveShortcutConfigSchema } from "@/schemas";
import type { ShortcutConfigView, ShortcutKey } from "@/models/ShortcutConfig";
import type Product from "@/models/Product";

type ApiShortcut = {
  id: string;
  key: ShortcutKey;
  product_id: string;
  product: {
    id: string;
    description: string | null;
    code: string | null;
    sale_price: string;
  } | null;
};

type ApiProduct = {
  id: string;
  business_id: string;
  code: string | null;
  codebar: string | null;
  description: string | null;
  price: string;
  sale_price: string;
  gain: string;
  amount: string;
  unit: string | null;
  image: string | null;
  image_name: string | null;
  client_bonus: string;
  supplier_id: string | null;
  catalog: boolean;
  details: string | null;
  last_update: string;
  creation_date: string;
};

function mapShortcut(config: ApiShortcut): ShortcutConfigView {
  return {
    id: config.id,
    key: config.key,
    productId: config.product_id,
    product: config.product
      ? {
          id: config.product.id,
          description: config.product.description || "",
          code: config.product.code || "",
          salePrice: Number(config.product.sale_price),
        }
      : null,
  };
}

function mapProduct(product: ApiProduct): Product {
  return {
    id: product.id,
    code: product.code || "",
    codebar: product.codebar || "",
    description: product.description || "",
    brand: "",
    category: "",
    subCategory: "",
    price: Number(product.price),
    salePrice: Number(product.sale_price),
    gain: Number(product.gain),
    amount: Number(product.amount),
    unit: product.unit || "unidades",
    image: product.image || "",
    imageName: product.image_name || "",
    images: [],
    client_bonus: Number(product.client_bonus),
    suplier: {
      id: product.supplier_id || "",
      name: "",
      email: "",
      phone: "",
      discount: 0,
      iva: 0,
      gain: 0,
      creation_date: new Date(product.creation_date),
    },
    catalog: product.catalog,
    details: product.details || "",
    last_update: new Date(product.last_update),
    creation_date: new Date(product.creation_date),
  } as Product;
}

function unauthorized() {
  return { error: "No autorizado" as const };
}

function sessionBusinessId(session: unknown): string | null {
  const value = session as { user?: { businessId?: string } } | null;
  return value?.user?.businessId ?? null;
}

export async function getShortcutConfigsAction(businessId: string) {
  try {
    const session = await auth();
    const current = sessionBusinessId(session);
    if (!current || businessId !== current) return unauthorized();

    const configs = await apiFetch<ApiShortcut[]>("/shortcuts");
    return { success: true as const, data: configs.map(mapShortcut) };
  } catch (error) {
    console.error("Error getting shortcut configs:", error);
    return {
      success: false as const,
      error: apiErrorMessage(error, "Error al obtener configuraciones de atajos"),
    };
  }
}

export async function saveShortcutConfigAction(
  businessId: string,
  key: ShortcutKey,
  productId: string,
) {
  try {
    const session = await auth();
    const current = sessionBusinessId(session);
    if (!current || businessId !== current) return unauthorized();

    const validation = SaveShortcutConfigSchema.safeParse({ key, productId });
    if (!validation.success) {
      return {
        success: false as const,
        error: validation.error.errors.map((e) => e.message).join(", "),
      };
    }

    const config = await apiFetch<ApiShortcut>(`/shortcuts/${key}`, {
      method: "PUT",
      json: { product_id: productId },
    });
    revalidatePath("/admin/settings");
    return { success: true as const, data: mapShortcut(config) };
  } catch (error) {
    console.error("Error saving shortcut config:", error);
    return {
      success: false as const,
      error: apiErrorMessage(error, "Error al guardar configuración de atajo"),
    };
  }
}

export async function deleteShortcutConfigAction(
  businessId: string,
  key: ShortcutKey,
) {
  try {
    const session = await auth();
    const current = sessionBusinessId(session);
    if (!current || businessId !== current) return unauthorized();

    await apiFetch<void>(`/shortcuts/${key}`, { method: "DELETE" });
    revalidatePath("/admin/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Error deleting shortcut config:", error);
    return {
      success: false as const,
      error: apiErrorMessage(error, "Error al eliminar configuración de atajo"),
    };
  }
}

export async function getProductByShortcutAction(
  key: ShortcutKey,
  overrideBusinessId?: string,
) {
  try {
    const session = await auth();
    const current = sessionBusinessId(session);
    if (!current) return unauthorized();
    if (overrideBusinessId && overrideBusinessId !== current) return unauthorized();

    try {
      const product = await apiFetch<ApiProduct>(`/shortcuts/${key}/product`);
      return { success: true as const, data: mapProduct(product) };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        (error as { status?: number }).status === 404
      ) {
        return { success: true as const, data: null };
      }
      throw error;
    }
  } catch (error) {
    console.error("Error getting product by shortcut:", error);
    return {
      success: false as const,
      error: apiErrorMessage(error, "Error al obtener producto por atajo"),
    };
  }
}
