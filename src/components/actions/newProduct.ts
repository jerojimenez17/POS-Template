"use server";

import { auth } from "../../../auth";
import { ProductSchema } from "@/schemas";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ApiRequestError, apiErrorMessage, apiFetch } from "@/lib/api/client";
import { parsePlanError } from "@/lib/plan-error";
import { getDailyUsage, checkDailyLimit, incrementDailyUsage } from "@/lib/daily-limits";

type NewProductInput = z.infer<typeof ProductSchema> & {
  imageUrls?: string[];
};

type ApiSupplier = {
  id: string;
  name: string;
};

async function supplierPrefix(supplierId?: string): Promise<string | null> {
  if (!supplierId) return null;
  try {
    const suppliers = await apiFetch<ApiSupplier[]>("/suppliers");
    const supplier = suppliers.find((item) => item.id === supplierId);
    if (!supplier) return null;
    return supplier.name.toLowerCase().replace(/\s+/g, "").slice(0, 3);
  } catch {
    return null;
  }
}

export const newProduct = async (values: NewProductInput) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  // Daily limit check for DEMO plan.
  const usage = await getDailyUsage(session.user.businessId);
  const dailyLimitCheck = await checkDailyLimit(
    session.user.businessId,
    "dailyProductsLimit",
    usage.productsCreated,
  );
  if (!dailyLimitCheck.allowed) {
    return {
      error: `Has superado el límite diario de creación de productos (${dailyLimitCheck.limit}).`,
    };
  }

  const validateFields = ProductSchema.safeParse(values);
  if (!validateFields.success) {
    return { error: "Campos Invalidos" };
  }

  const data = validateFields.data;

  try {
    const prefix = await supplierPrefix(data.supplier);
    const finalCode =
      data.code && prefix && !data.code.startsWith(`${prefix}-`)
        ? `${prefix}-${data.code}`
        : data.code;

    await apiFetch("/products", {
      method: "POST",
      json: {
        code: finalCode,
        codebar: data.codebar || null,
        description: data.description,
        brand_id: data.brand || null,
        category_id: data.category || null,
        subcategory_id: data.subCategory || null,
        supplier_id: data.supplier || null,
        price: data.price,
        gain: data.gain,
        amount: data.amount,
        unit: data.unit,
        image: typeof data.image === "string" ? data.image : null,
        image_name: typeof data.imageName === "string" ? data.imageName : null,
        client_bonus: data.client_bonus,
        catalog: data.catalog !== undefined ? data.catalog : true,
        details: data.details || null,
        image_urls: values.imageUrls ?? [],
      },
    });

    await incrementDailyUsage(session.user.businessId, "productsCreated");
    revalidatePath("/stock");
    return { success: "Producto cargado con éxito" };
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === "LIMIT_EXCEEDED") {
      const parsed = parsePlanError(error.message);
      return {
        error: error.message,
        errorCode: parsed.isPlanError ? "LIMIT_EXCEEDED" : undefined,
      };
    }
    console.error(error);
    return { error: apiErrorMessage(error, "Error al crear producto") };
  }
};
