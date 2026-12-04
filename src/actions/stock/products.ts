"use server";

import type {
  Brand,
  Category,
  Product,
  ProductImage,
  Subcategory,
  Supplier,
} from "@/types/domain";
import { revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { ApiRequestError, apiErrorMessage, apiFetch } from "@/lib/api/client";
import { fail } from "@/lib/action-result";
import { assertWritePermission } from "@/lib/auth-gates";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { PAGINATION } from "@/lib/pagination";
import { pusherServer } from "@/lib/pusher-server";

type ApiProduct = {
  id: string;
  business_id: string;
  code: string | null;
  codebar: string | null;
  description: string | null;
  brand_id: string | null;
  brand: string | null;
  category_id: string | null;
  category: string | null;
  subcategory_id: string | null;
  subcategory: string | null;
  supplier_id: string | null;
  supplier: string | null;
  price: string;
  sale_price: string;
  gain: string;
  amount: string;
  unit: string | null;
  image: string | null;
  image_name: string | null;
  client_bonus: string;
  catalog: boolean;
  details: string | null;
  images: string[];
  image_records: { id: string; url: string }[];
  last_update: string;
  creation_date: string;
};

type ApiPage = {
  data: ApiProduct[];
  page: {
    next_cursor: string | null;
    has_more: boolean;
    limit: number;
    total?: number | null;
    page?: number | null;
    page_size?: number | null;
  };
};

type ApiSupplier = {
  id: string;
  name: string;
};

export type ProductWithRelations = Product & {
  supplier?: Supplier | null;
  brand?: Brand | null;
  category?: Category | null;
  subCategory?: Subcategory | null;
  images?: ProductImage[];
};

interface UpdateProductInput {
  code?: string;
  codebar?: string;
  description?: string;
  brandId?: string | null;
  categoryId?: string | null;
  subCategoryId?: string | null;
  price?: number | string;
  gain?: number | string;
  amount?: number | string;
  unit?: string;
  image?: string | null;
  imageName?: string | null;
  client_bonus?: number | string;
  supplierId?: string | null;
  catalog?: boolean;
  details?: string | null;
  /** URLs of images already uploaded by the caller (e.g. via Firebase). */
  imageUrls?: string[];
  imagesToDelete?: string[];
}

interface ProductFilters {
  search?: string;
  categoryId?: string;
  brandId?: string;
  unit?: string;
  supplierId?: string;
  recentlyModified?: boolean;
}

function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number(value);
}

function mapProduct(product: ApiProduct): ProductWithRelations {
  const businessId = product.business_id;
  const brand = product.brand_id
    ? ({
        id: product.brand_id,
        name: product.brand || "",
        businessId,
        createdAt: new Date(product.creation_date),
        updatedAt: new Date(product.last_update),
      } satisfies Brand)
    : null;
  const category = product.category_id
    ? ({
        id: product.category_id,
        name: product.category || "",
        businessId,
        createdAt: new Date(product.creation_date),
        updatedAt: new Date(product.last_update),
      } satisfies Category)
    : null;
  const subCategory = product.subcategory_id
    ? ({
        id: product.subcategory_id,
        name: product.subcategory || "",
        businessId,
        categoryId: product.category_id || "",
        createdAt: new Date(product.creation_date),
        updatedAt: new Date(product.last_update),
      } satisfies Subcategory)
    : null;
  const supplier = product.supplier_id
    ? ({
        id: product.supplier_id,
        name: product.supplier || "",
        businessId,
        email: null,
        phone: null,
        discount: 0,
        iva: 0,
        gain: 0,
        creation_date: new Date(product.creation_date),
        excelColumnMapping: null,
      } satisfies Supplier)
    : null;
  const images = product.image_records.map(
    (image) =>
      ({
        id: image.id,
        productId: product.id,
        url: image.url,
        createdAt: new Date(product.creation_date),
      }) satisfies ProductImage,
  );

  return {
    id: product.id,
    code: product.code,
    codebar: product.codebar,
    description: product.description,
    brandId: product.brand_id,
    categoryId: product.category_id,
    subCategoryId: product.subcategory_id,
    price: toNumber(product.price),
    salePrice: toNumber(product.sale_price),
    gain: toNumber(product.gain),
    amount: toNumber(product.amount),
    unit: product.unit,
    image: product.image,
    imageName: product.image_name,
    client_bonus: toNumber(product.client_bonus),
    supplierId: product.supplier_id,
    businessId,
    catalog: product.catalog,
    details: product.details,
    last_update: new Date(product.last_update),
    creation_date: new Date(product.creation_date),
    supplier,
    brand,
    category,
    subCategory,
    images,
  };
}

function appendParam(params: URLSearchParams, key: string, value: unknown) {
  if (value === undefined || value === null || value === "") return;
  params.set(key, String(value));
}

async function fetchProductsPage(params: URLSearchParams): Promise<ApiPage> {
  const query = params.toString();
  return apiFetch<ApiPage>(`/products${query ? `?${query}` : ""}`);
}

async function fetchAllProducts(params: URLSearchParams): Promise<ApiProduct[]> {
  const all: ApiProduct[] = [];
  let page = 1;
  while (page <= 100) {
    params.set("page", String(page));
    params.set("page_size", String(PAGINATION.MAX_PAGE_SIZE));
    const result = await fetchProductsPage(params);
    all.push(...result.data);
    const total = result.page.total ?? all.length;
    if (result.data.length === 0 || all.length >= total) break;
    page += 1;
  }
  return all;
}

async function supplierCodePrefix(supplierId?: string | null): Promise<string | null> {
  if (!supplierId) return null;
  try {
    const suppliers = await apiFetch<ApiSupplier[]>("/suppliers");
    const supplier = suppliers.find((item) => item.id === supplierId);
    if (!supplier) return null;
    return supplier.name.toLowerCase().replace(/\s+/g, "").slice(0, 3);
  } catch (error) {
    console.error("Error fetching supplier prefix", apiErrorMessage(error, "unknown"));
    return null;
  }
}

function applySupplierPrefix(code: string | null | undefined, prefix: string | null) {
  if (!code || !prefix || code.startsWith(`${prefix}-`)) return code ?? null;
  return `${prefix}-${code}`;
}

export const createProduct = async (data: Product) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  const permission = await assertWritePermission();
  if (!permission.success) return { error: permission.error, code: permission.code };

  const initialAmount = data.amount ? toNumber(data.amount) : 0;
  if (isNaN(initialAmount) || initialAmount < 0) {
    return { error: "La cantidad inicial no puede ser negativa." };
  }

  try {
    const prefix = await supplierCodePrefix(data.supplierId);
    const product = await apiFetch<ApiProduct>("/products", {
      method: "POST",
      json: {
        code: applySupplierPrefix(data.code, prefix),
        codebar: data.codebar || null,
        description: data.description,
        brand_id: data.brandId || null,
        category_id: data.categoryId || null,
        subcategory_id: data.subCategoryId || null,
        supplier_id: data.supplierId || null,
        price: toNumber(data.price),
        gain: toNumber(data.gain),
        amount: initialAmount,
        unit: data.unit,
        image: typeof data.image === "string" ? data.image : null,
        image_name: typeof data.imageName === "string" ? data.imageName : null,
        client_bonus: toNumber(data.client_bonus),
        catalog: data.catalog !== undefined ? data.catalog : true,
        details: data.details || null,
      },
    });

    await pusherServer.trigger(
      `movements-${session.user.businessId}`,
      "refresh",
      { type: "product-created" },
    );
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Producto cargado", product: mapProduct(product) };
  } catch (error) {
    console.error(error);
    return { error: apiErrorMessage(error, "Error al cargar producto") };
  }
};

export const updateProduct = async (id: string, data: UpdateProductInput) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  const permission = await assertWritePermission();
  if (!permission.success) return { error: permission.error, code: permission.code };

  const willChangeAmount = data.amount !== undefined;
  const proposedAmount = willChangeAmount ? toNumber(data.amount!) : NaN;
  if (willChangeAmount && (isNaN(proposedAmount) || proposedAmount < 0)) {
    return { error: "La cantidad no puede ser negativa." };
  }

  try {
    const prefix = await supplierCodePrefix(data.supplierId);
    const payload: Record<string, unknown> = {};
    if (data.code !== undefined) payload.code = applySupplierPrefix(data.code, prefix);
    if (data.codebar !== undefined) payload.codebar = data.codebar || null;
    if (data.description !== undefined) payload.description = data.description;
    if ("brandId" in data) payload.brand_id = data.brandId ?? null;
    if ("categoryId" in data) payload.category_id = data.categoryId ?? null;
    if ("subCategoryId" in data) payload.subcategory_id = data.subCategoryId ?? null;
    if ("supplierId" in data) payload.supplier_id = data.supplierId ?? null;
    if (data.price !== undefined) payload.price = toNumber(data.price);
    if (data.gain !== undefined) payload.gain = toNumber(data.gain);
    if (willChangeAmount) payload.amount = proposedAmount;
    if (data.unit !== undefined) payload.unit = data.unit;
    if ("image" in data) payload.image = data.image;
    if ("imageName" in data) payload.image_name = data.imageName;
    if (data.client_bonus !== undefined) {
      payload.client_bonus = toNumber(data.client_bonus);
    }
    if (data.catalog !== undefined) payload.catalog = data.catalog;
    if (data.details !== undefined) payload.details = data.details;
    if (data.imageUrls !== undefined) payload.image_urls = data.imageUrls;
    if (data.imagesToDelete !== undefined) {
      payload.images_to_delete = data.imagesToDelete;
    }

    const product = await apiFetch<ApiProduct>(`/products/${id}`, {
      method: "PATCH",
      json: payload,
    });

    await pusherServer.trigger(
      `movements-${session.user.businessId}`,
      "refresh",
      { type: "product-updated" },
    );
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Producto actualizado", product: mapProduct(product) };
  } catch (error) {
    console.error(error);
    return { error: apiErrorMessage(error, "Error al actualizar producto") };
  }
};

export const updateStockAmount = async (productId: string, discountValue: number) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  const permission = await assertWritePermission();
  if (!permission.success) return { error: permission.error, code: permission.code };

  if (discountValue === 0) return { success: true };

  try {
    await apiFetch<ApiProduct>(`/products/${productId}/stock-adjustments`, {
      method: "POST",
      json: { delta: -discountValue, reason: "Ajuste manual" },
    });
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true };
  } catch (error) {
    if (error instanceof ApiRequestError) {
      if (error.code === "NOT_FOUND") {
        return fail("Producto no encontrado", "NOT_FOUND");
      }
      if (error.status === 422) {
        return fail("Stock insuficiente", "VALIDATION_ERROR");
      }
    }
    console.error("Error updating stock amount:", error);
    return fail(apiErrorMessage(error, "Error al actualizar stock"));
  }
};

export const deleteProduct = async (id: string) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  const permission = await assertWritePermission();
  if (!permission.success) return { error: permission.error, code: permission.code };

  try {
    await apiFetch<void>(`/products/${id}`, { method: "DELETE" });
    await pusherServer.trigger(
      `movements-${session.user.businessId}`,
      "refresh",
      { type: "product-deleted" },
    );
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Producto eliminado" };
  } catch (error) {
    console.error(error);
    return { error: apiErrorMessage(error, "Error al eliminar producto") };
  }
};

export const getProducts = async (): Promise<ProductWithRelations[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    return (await fetchAllProducts(new URLSearchParams())).map(mapProduct);
  } catch (error) {
    console.error(error);
    return [];
  }
};

export const getProductsPaginated = async (params: {
  page?: number;
  pageSize?: number;
  search?: string;
  categoryId?: string;
  brandId?: string;
  unit?: string;
  codeOnly?: boolean;
  exactCode?: boolean;
}) => {
  const session = await auth();
  if (!session?.user?.businessId) {
    return { products: [], total: 0, page: 1, pageSize: 25, totalPages: 0 };
  }

  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(
    PAGINATION.MAX_PAGE_SIZE,
    Math.max(1, params.pageSize || PAGINATION.DEFAULT_PAGE_SIZE),
  );
  const query = new URLSearchParams();
  appendParam(query, "page", page);
  appendParam(query, "page_size", pageSize);
  appendParam(query, "search", params.search?.trim());
  appendParam(query, "category_id", params.categoryId);
  appendParam(query, "brand_id", params.brandId);
  appendParam(query, "unit", params.unit);
  if (params.codeOnly) query.set("code_only", "true");
  if (params.exactCode) query.set("exact_code", "true");

  try {
    const result = await fetchProductsPage(query);
    const total = result.page.total ?? result.data.length;
    return {
      products: result.data.map(mapProduct),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  } catch (error) {
    console.error("Error fetching paginated products:", error);
    return { products: [], total: 0, page, pageSize, totalPages: 0 };
  }
};

export const getProductByCode = async (code: string): Promise<ProductWithRelations | null> => {
  const session = await auth();
  if (!session?.user?.businessId) return null;

  try {
    const product = await apiFetch<ApiProduct>(
      `/products/lookup?code=${encodeURIComponent(code)}`,
    );
    return mapProduct(product);
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 404) {
      console.error(error);
    }
    return null;
  }
};

export const getProductCurrentPrice = async (
  productId: string,
): Promise<{ salePrice: number } | null> => {
  const session = await auth();
  if (!session?.user?.businessId) return null;

  try {
    const prices = await apiFetch<Record<string, string>>(
      `/products/prices?ids=${encodeURIComponent(productId)}`,
    );
    const price = prices[productId];
    return price === undefined ? null : { salePrice: Number(price) };
  } catch (error) {
    console.error("Error fetching product price:", error);
    return null;
  }
};

export const getProductsCurrentPrices = async (
  productIds: string[],
): Promise<Record<string, number>> => {
  const session = await auth();
  if (!session?.user?.businessId || productIds.length === 0) return {};

  try {
    const chunks: string[][] = [];
    for (let index = 0; index < productIds.length; index += 100) {
      chunks.push(productIds.slice(index, index + 100));
    }
    const responses = await Promise.all(
      chunks.map((chunk) =>
        apiFetch<Record<string, string>>(
          `/products/prices?ids=${encodeURIComponent(chunk.join(","))}`,
        ),
      ),
    );
    return Object.fromEntries(
      responses.flatMap((prices) =>
        Object.entries(prices).map(([id, price]) => [id, Number(price)]),
      ),
    );
  } catch (error) {
    console.error("Error fetching product prices:", error);
    return {};
  }
};

export const getProductsBySearch = async (
  query: string,
  supplierId?: string,
): Promise<ProductWithRelations[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    const params = new URLSearchParams({
      search: query,
      page: "1",
      page_size: String(PAGINATION.PRODUCTS_SEARCH_MAX),
    });
    appendParam(params, "supplier_id", supplierId);
    return (await fetchProductsPage(params)).data.map(mapProduct);
  } catch (error) {
    console.error(error);
    return [];
  }
};

export const getProductsFiltered = async (
  filters: ProductFilters,
): Promise<ProductWithRelations[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    const params = new URLSearchParams();
    appendParam(params, "search", filters.search?.trim());
    appendParam(params, "category_id", filters.categoryId);
    appendParam(params, "brand_id", filters.brandId);
    appendParam(params, "unit", filters.unit);
    appendParam(params, "supplier_id", filters.supplierId);
    if (filters.recentlyModified) params.set("recently_modified", "true");
    return (await fetchAllProducts(params)).map(mapProduct);
  } catch (error) {
    console.error("Error fetching filtered products:", error);
    return [];
  }
};

export const getFilteredProductIds = async (
  filters: ProductFilters,
): Promise<string[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    const params = new URLSearchParams();
    appendParam(params, "search", filters.search?.trim());
    appendParam(params, "category_id", filters.categoryId);
    appendParam(params, "brand_id", filters.brandId);
    appendParam(params, "unit", filters.unit);
    appendParam(params, "supplier_id", filters.supplierId);
    if (filters.recentlyModified) params.set("recently_modified", "true");
    return (await fetchAllProducts(params)).map((product) => product.id);
  } catch (error) {
    console.error("Error fetching filtered product ids:", error);
    return [];
  }
};

export const toggleProductCatalogAction = async (
  productId: string,
  catalog: boolean,
) => {
  const session = await auth();
  if (!session?.user?.businessId) return { error: "No autorizado" };

  const permission = await assertWritePermission();
  if (!permission.success) return { error: permission.error, code: permission.code };

  try {
    await apiFetch<ApiProduct>(`/products/${productId}/catalog-visibility`, {
      method: "PATCH",
      json: { catalog },
    });
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: true };
  } catch (error) {
    console.error("Error toggling catalog:", error);
    return {
      error: apiErrorMessage(
        error,
        "No se pudo actualizar la visibilidad en el catálogo",
      ),
    };
  }
};

export const getProductsByCode = async (
  code: string,
): Promise<ProductWithRelations[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    const params = new URLSearchParams({
      search: code,
      exact_code: "true",
      page: "1",
      page_size: String(PAGINATION.MAX_PAGE_SIZE),
    });
    return (await fetchProductsPage(params)).data.map(mapProduct);
  } catch (error) {
    console.error(error);
    return [];
  }
};

export const getSuppliersForFilter = async (): Promise<
  { id: string; name: string }[]
> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    const suppliers = await apiFetch<ApiSupplier[]>("/suppliers");
    return suppliers.map((supplier) => ({
      id: supplier.id,
      name: supplier.name,
    }));
  } catch (error) {
    console.error(error);
    return [];
  }
};
