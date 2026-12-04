"use server";

import { apiFetch } from "@/lib/api/client";

export interface PublicProduct {
  id: string;
  code: string | null;
  description: string | null;
  brand: string | null;
  category: string | null;
  salePrice: number;
  unit: string | null;
  image: string | null;
  images: string[];
  amount: number;
  details: string | null;
  catalog?: boolean;
}

type ApiPublicProduct = {
  id: string;
  code: string | null;
  codebar: string | null;
  description: string | null;
  category: string | null;
  brand: string | null;
  price: string;
  unit: string | null;
  image: string | null;
  images: string[];
  details: string | null;
  stock: string;
  available: boolean;
};

type ApiPublicPage = {
  data: ApiPublicProduct[];
  page: { next_cursor: string | null; has_more: boolean; limit: number };
};

function mapProduct(product: ApiPublicProduct): PublicProduct {
  return {
    id: product.id,
    code: product.code,
    description: product.description,
    brand: product.brand,
    category: product.category,
    salePrice: Number(product.price),
    unit: product.unit,
    image: product.image,
    images: product.images,
    amount: Number(product.stock),
    details: product.details,
    catalog: true,
  };
}

export const getPublicProductsByBusinessId = async (
  _businessId: string,
  slug?: string,
): Promise<PublicProduct[]> => {
  if (!slug) return [];
  const products: ApiPublicProduct[] = [];
  let cursor: string | null = null;
  do {
    const query = new URLSearchParams({ limit: "100" });
    if (cursor) query.set("cursor", cursor);
    const page = await apiFetch<ApiPublicPage>(
      `/public/businesses/${encodeURIComponent(slug)}/catalog?${query.toString()}`,
    );
    products.push(...page.data);
    cursor = page.page.next_cursor;
    if (!page.page.has_more) break;
  } while (cursor);
  return products.map(mapProduct);
};

export const getPublicProductById = async (
  _businessId: string,
  productId: string,
  slug?: string,
): Promise<PublicProduct | null> => {
  if (!slug) return null;
  try {
    const product = await apiFetch<ApiPublicProduct>(
      `/public/businesses/${encodeURIComponent(slug)}/products/${encodeURIComponent(productId)}`,
    );
    return mapProduct(product);
  } catch {
    return null;
  }
};
