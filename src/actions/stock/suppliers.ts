"use server";

import type { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import {
  supplierExcelColumnMappingSchema,
  type SupplierExcelColumnMapping,
} from "@/lib/supplier-excel-column-mapping";

type ApiSupplier = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  discount: string;
  iva: string;
  gain: string;
  creation_date: string;
};

export type Supplier = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  discount: number;
  iva: number;
  gain: number;
  creation_date: Date;
  businessId: string;
  excelColumnMapping: Prisma.JsonValue;
};

function mapSupplier(supplier: ApiSupplier): Supplier {
  return {
    id: supplier.id,
    name: supplier.name,
    email: supplier.email,
    phone: supplier.phone,
    discount: Number(supplier.discount),
    iva: Number(supplier.iva),
    gain: Number(supplier.gain),
    creation_date: new Date(supplier.creation_date),
    businessId: "",
    excelColumnMapping: null,
  };
}

export const createSupplier = async (data: {
  name: string;
  email?: string;
  phone?: string;
  discount?: number;
  iva?: number;
  gain?: number;
}) => {
  try {
    const supplier = await apiFetch<ApiSupplier>("/suppliers", {
      method: "POST",
      json: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        discount: data.discount ?? 0,
        iva: data.iva ?? 0,
        gain: data.gain ?? 0,
      },
    });
    revalidateTag(CACHE_TAGS.STOCK, "max");
    return { success: "Proveedor creado", supplier: mapSupplier(supplier) };
  } catch (error) {
    return { error: apiErrorMessage(error, "Error al crear proveedor") };
  }
};

export const getSuppliers = async (): Promise<Supplier[]> => {
  try {
    const suppliers = await apiFetch<ApiSupplier[]>("/suppliers");
    return suppliers.map(mapSupplier);
  } catch (error) {
    console.error("Error fetching suppliers", apiErrorMessage(error, "unknown"));
    return [];
  }
};

export const getSupplierExcelColumnMapping = async (
  supplierId: string,
): Promise<{ mapping?: SupplierExcelColumnMapping | null; error?: string }> => {
  if (!supplierId?.trim()) {
    return { error: "Proveedor no encontrado o no autorizado" };
  }
  try {
    const mapping = await apiFetch<Record<string, string>>(
      `/suppliers/${encodeURIComponent(supplierId.trim())}/excel-mapping`,
    );
    if (Object.keys(mapping).length === 0) return { mapping: null };
    const parsed = supplierExcelColumnMappingSchema.safeParse(mapping);
    return parsed.success
      ? { mapping: parsed.data }
      : { error: "La configuración de columnas del proveedor no es válida" };
  } catch (error) {
    return {
      error: apiErrorMessage(
        error,
        "Error al obtener la configuración de columnas del proveedor",
      ),
    };
  }
};

export const saveSupplierExcelColumnMapping = async (
  supplierId: string,
  mapping: SupplierExcelColumnMapping,
): Promise<{ success?: boolean; error?: string }> => {
  if (!supplierId?.trim()) {
    return { error: "Proveedor no encontrado o no autorizado" };
  }
  const parsed = supplierExcelColumnMappingSchema.safeParse(mapping);
  if (!parsed.success) {
    return { error: "La configuración de columnas no es válida" };
  }
  try {
    await apiFetch(`/suppliers/${encodeURIComponent(supplierId.trim())}/excel-mapping`, {
      method: "PUT",
      json: { mapping: parsed.data },
    });
    return { success: true };
  } catch (error) {
    return {
      error: apiErrorMessage(
        error,
        "Error al guardar la configuración de columnas del proveedor",
      ),
    };
  }
};
