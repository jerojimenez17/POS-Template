"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { assertWritePermission } from "@/lib/auth-gates";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { pusherServer } from "@/lib/pusher-server";

export interface BulkProductInput {
  code: string;
  description: string;
  price: number;
  amount?: number | null;
  brandName?: string;
  categoryName?: string;
  subCategoryName?: string;
  unit?: string;
  catalog?: boolean;
  details?: string;
  supplierId?: string;
  codebar?: string;
}

export interface PreviewProductItem extends BulkProductInput {
  status: "create" | "update" | "ignore";
}

export interface PreviewProductsBulkResult {
  success?: boolean;
  error?: string;
  preview?: {
    createdCount: number;
    updatedCount: number;
    ignoredCount: number;
    items: PreviewProductItem[];
  };
}

type ApiBulkPreviewItem = {
  row_index: number;
  action: "CREATE" | "UPDATE" | "IGNORE";
  code: string | null;
  description: string;
};

type ApiBulkPreview = {
  items: ApiBulkPreviewItem[];
  create_count: number;
  update_count: number;
  ignore_count: number;
};

type ApiBulkImport = {
  created: number;
  updated: number;
  ignored: number;
};

type ApiProduct = {
  id: string;
  price: string;
  sale_price: string;
  amount: string;
};

type ApiPage<T> = {
  data: T[];
  page: { total?: number | null };
};

type ApiSupplier = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  discount: string;
  iva: string;
  gain: string;
};

function toBulkRow(item: BulkProductInput) {
  return {
    code: item.code,
    codebar: item.codebar,
    description: item.description,
    price: item.price,
    amount: item.amount ?? undefined,
    brand_name: item.brandName,
    category_name: item.categoryName,
    subcategory_name: item.subCategoryName,
    supplier_id: item.supplierId,
    unit: item.unit,
    catalog: item.catalog !== undefined ? item.catalog : true,
    details: item.details,
  };
}

function bulkOptions(
  updateExisting?: boolean,
  updateOnly?: boolean,
  discount?: number,
  iva?: number,
  gain?: number,
  supplierId?: string,
  metadataOnly?: boolean,
) {
  const options: Record<string, unknown> = {
    update_existing: Boolean(updateExisting),
    update_only: Boolean(updateOnly),
    metadata_only: Boolean(metadataOnly),
  };
  if (supplierId) options.supplier_id = supplierId;
  if (Number.isFinite(discount)) options.discount = discount;
  if (Number.isFinite(iva)) options.iva = iva;
  if (Number.isFinite(gain)) options.gain = gain;
  return options;
}

async function fetchProductsByIds(ids: string[]): Promise<ApiProduct[]> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return [];
  const chunks: string[][] = [];
  for (let index = 0; index < unique.length; index += 100) {
    chunks.push(unique.slice(index, index + 100));
  }
  const pages = await Promise.all(
    chunks.map((chunk) =>
      apiFetch<ApiPage<ApiProduct>>(
        `/products?ids=${encodeURIComponent(chunk.join(","))}&page_size=100`,
      ),
    ),
  );
  return pages.flatMap((page) => page.data);
}

export const previewProductsBulk = async (
  productsData: BulkProductInput[],
  updateExisting?: boolean,
  updateOnly?: boolean,
  discount?: number,
  iva?: number,
  gain?: number,
  supplierId?: string,
  metadataOnly?: boolean,
): Promise<PreviewProductsBulkResult> => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  try {
    const result = await apiFetch<ApiBulkPreview>("/products/bulk/preview", {
      method: "POST",
      json: {
        rows: productsData.map(toBulkRow),
        ...bulkOptions(
          updateExisting,
          updateOnly,
          discount,
          iva,
          gain,
          supplierId,
          metadataOnly,
        ),
      },
    });

    const items: PreviewProductItem[] = result.items.map((item) => {
      const original = productsData[item.row_index] ?? {
        code: item.code ?? "",
        description: item.description,
        price: 0,
      };
      return {
        ...original,
        status: item.action.toLowerCase() as PreviewProductItem["status"],
      };
    });

    return {
      success: true,
      preview: {
        createdCount: result.create_count,
        updatedCount: result.update_count,
        ignoredCount: result.ignore_count,
        items,
      },
    };
  } catch (error) {
    console.error("Preview bulk error:", error);
    return { error: apiErrorMessage(error, "Error al generar vista previa") };
  }
};

export const createProductsBulk = async (
  productsData: BulkProductInput[],
  updateExisting?: boolean,
  updateOnly?: boolean,
  discount?: number,
  iva?: number,
  gain?: number,
  supplierId?: string,
) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  const permission = await assertWritePermission();
  if (!permission.success) return { error: permission.error, code: permission.code };

  try {
    const result = await processBulkProductBatch(
      productsData,
      updateExisting,
      updateOnly,
      discount,
      iva,
      gain,
      supplierId,
    );
    if ("error" in result) return { error: result.error };

    await finalizeBulkImport(supplierId, discount, iva, gain);

    if (result.updatedCount > 0) {
      return {
        success: `Se actualizaron ${result.updatedCount} productos y se crearon ${result.createdCount} productos exitosamente`,
      };
    }
    return { success: `Se cargaron ${result.createdCount} productos exitosamente` };
  } catch (error) {
    console.error("Bulk create error:", error);
    return { error: apiErrorMessage(error, "Error al cargar productos masivamente") };
  }
};

export const bulkUpdatePrices = async (
  productIds: string[],
  percentage: number,
) => {
  if (!productIds || productIds.length === 0) {
    return { success: false, error: "No se seleccionaron productos" };
  }
  if (percentage < 0 || percentage > 100) {
    return { success: false, error: "Porcentaje inválido" };
  }

  const session = await auth();
  if (!session?.user?.businessId) {
    return { success: false, error: "No autorizado" };
  }

  const permission = await assertWritePermission();
  if (!permission.success) {
    return { success: false, error: permission.error, code: permission.code };
  }

  try {
    const factor = (100 + percentage) / 100;
    const products = await fetchProductsByIds(productIds);
    const items = products.map((product) => {
      const price = Number(product.price);
      const newSalePrice = Number(product.sale_price) * factor;
      const gain =
        price === 0 ? 0 : ((newSalePrice - price) / price) * 100;
      return {
        product_id: product.id,
        price,
        gain,
      };
    });
    if (items.length > 0) {
      await apiFetch("/products/bulk/prices", {
        method: "POST",
        json: { items },
      });
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true };
  } catch (error) {
    console.error("Error updating prices:", error);
    return {
      success: false,
      error: apiErrorMessage(error, "Error al actualizar precios"),
    };
  }
};

export const bulkUpdateAmounts = async (
  productIds: string[],
  amountChange: number,
  mode: "set" | "add" | "subtract",
) => {
  if (!productIds || productIds.length === 0) {
    return { success: false, error: "No se seleccionaron productos" };
  }
  if (isNaN(amountChange) || amountChange < 0) {
    return { success: false, error: "Cantidad inválida" };
  }

  const session = await auth();
  if (!session?.user?.businessId) {
    return { success: false, error: "No autorizado" };
  }

  const permission = await assertWritePermission();
  if (!permission.success) {
    return { success: false, error: permission.error, code: permission.code };
  }

  try {
    const products = await fetchProductsByIds(productIds);
    const items = products.map((product) => {
      const current = Number(product.amount);
      const next =
        mode === "set"
          ? amountChange
          : mode === "add"
            ? current + amountChange
            : current - amountChange;
      return { product_id: product.id, amount: next };
    });
    if (items.some((item) => item.amount < 0)) {
      return { success: false, error: "Stock insuficiente" };
    }
    if (items.length > 0) {
      await apiFetch("/products/bulk/amounts", {
        method: "POST",
        json: { items },
      });
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true };
  } catch (error) {
    console.error("Error updating amounts:", error);
    return {
      success: false,
      error: apiErrorMessage(error, "Error al actualizar stock"),
    };
  }
};

export const processBulkProductBatch = async (
  productsData: BulkProductInput[],
  updateExisting?: boolean,
  updateOnly?: boolean,
  discount?: number,
  iva?: number,
  gain?: number,
  supplierId?: string,
  metadataOnly?: boolean,
): Promise<{ createdCount: number; updatedCount: number } | { error: string }> => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  try {
    const result = await apiFetch<ApiBulkImport>("/products/bulk", {
      method: "POST",
      json: {
        rows: productsData.map(toBulkRow),
        ...bulkOptions(
          updateExisting,
          updateOnly,
          discount,
          iva,
          gain,
          supplierId,
          metadataOnly,
        ),
      },
    });
    return { createdCount: result.created, updatedCount: result.updated };
  } catch (error) {
    console.error("Batch processing error:", error);
    return { error: apiErrorMessage(error, "Error al procesar lote de productos") };
  }
};

export const finalizeBulkImport = async (
  supplierId?: string,
  discount?: number,
  iva?: number,
  gain?: number,
): Promise<{ success?: string; error?: string }> => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  try {
    const applyPriceFormula =
      Number.isFinite(discount) ||
      Number.isFinite(iva) ||
      Number.isFinite(gain);
    if (supplierId && applyPriceFormula) {
      const suppliers = await apiFetch<ApiSupplier[]>("/suppliers");
      const supplier = suppliers.find((item) => item.id === supplierId);
      if (supplier) {
        await apiFetch(`/suppliers/${encodeURIComponent(supplierId)}`, {
          method: "PATCH",
          json: {
            name: supplier.name,
            email: supplier.email,
            phone: supplier.phone,
            discount: Number.isFinite(discount)
              ? discount
              : Number(supplier.discount),
            iva: Number.isFinite(iva) ? iva : Number(supplier.iva),
            gain: Number.isFinite(gain) ? gain : Number(supplier.gain),
          },
        });
      }
    }

    try {
      await pusherServer.trigger(
        `movements-${session.user.businessId}`,
        "refresh",
        { type: "product-created" },
      );
    } catch {
      // Pusher is best-effort; the API write already succeeded.
    }

    try {
      revalidatePath("/stock");
    } catch {
      // Revalidation outside a request context is harmless in tests.
    }
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Importación finalizada" };
  } catch (error) {
    console.error("Finalization error:", error);
    return {
      error: apiErrorMessage(error, "Error al finalizar importación"),
    };
  }
};
