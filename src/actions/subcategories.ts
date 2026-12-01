"use server";

import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

export type ApiSubcategory = {
  id: string;
  name: string;
  categoryId: string;
};

type SubcategoryResponse = {
  id: string;
  name: string;
  category_id: string;
};

function mapSubcategory(item: SubcategoryResponse): ApiSubcategory {
  return {
    id: item.id,
    name: item.name,
    categoryId: item.category_id,
  };
}

export const getSubcategories = async (
  categoryId?: string,
): Promise<ApiSubcategory[]> => {
  try {
    const query = categoryId
      ? `?category_id=${encodeURIComponent(categoryId)}`
      : "";
    const rows = await apiFetch<SubcategoryResponse[]>(`/subcategories${query}`);
    return rows.map(mapSubcategory);
  } catch (error) {
    console.error("Error fetching subcategories", apiErrorMessage(error, "unknown"));
    return [];
  }
};

export const createSubcategory = async (name: string, categoryId: string) => {
  try {
    const subcategory = await apiFetch<SubcategoryResponse>("/subcategories", {
      method: "POST",
      json: { name, category_id: categoryId },
    });
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Subcategoría creada", subcategory: mapSubcategory(subcategory) };
  } catch (error) {
    return { error: apiErrorMessage(error, "Error al crear subcategoría") };
  }
};
