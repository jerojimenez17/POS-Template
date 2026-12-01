"use server";

import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

export type ApiBrand = { id: string; name: string };

export const getBrands = async (): Promise<ApiBrand[]> => {
  try {
    return await apiFetch<ApiBrand[]>("/brands");
  } catch (error) {
    console.error("Error fetching brands", apiErrorMessage(error, "unknown"));
    return [];
  }
};

export const createBrand = async (name: string) => {
  try {
    const brand = await apiFetch<ApiBrand>("/brands", {
      method: "POST",
      json: { name },
    });
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Marca creada", brand };
  } catch (error) {
    return { error: apiErrorMessage(error, "Error al crear marca") };
  }
};
