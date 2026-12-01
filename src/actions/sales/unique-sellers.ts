"use server";

import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";

export const getUniqueSellersAction = async (): Promise<string[]> => {
  const session = await auth();
  if (!session?.user?.businessId) return [];

  try {
    return await apiFetch<string[]>("/sales/sellers");
  } catch (error) {
    console.error("Error fetching unique sellers:", error);
    return [];
  }
};
