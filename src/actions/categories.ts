"use server";

import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

export type ApiCategory = { id: string; name: string };

export const getCategories = async (): Promise<ApiCategory[]> => {
  try {
    return await apiFetch<ApiCategory[]>("/categories");
  } catch (error) {
    console.error("Error fetching categories", apiErrorMessage(error, "unknown"));
    return [];
  }
};

export const createCategory = async (name: string) => {
  try {
    const category = await apiFetch<ApiCategory>("/categories", {
      method: "POST",
      json: { name },
    });
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Categoría creada", category };
  } catch (error) {
    return { error: apiErrorMessage(error, "Error al crear categoría") };
  }
};
