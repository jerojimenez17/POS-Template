"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { ApiRequestError, apiFetch } from "@/lib/api/client";
import type { ErrorCode } from "@/lib/action-result";
import { clientFormSchema, deleteClientSchema, updateClientSchema } from "@/schemas";

export interface ClientListItem {
  id: string;
  name: string;
  address: string | null;
  cellPhone: string | null;
  cuit: string | null;
  ivaCondition: string | null;
  fiscalDocumentType: "CUIT" | "DNI" | null;
  fiscalDocumentNumber: string | null;
  email: string | null;
  balance: number;
  date: Date;
  last_update: Date;
}

export interface PaymentVoucherClientEditData {
  id: string;
  name: string;
  address: string | null;
  cellPhone: string | null;
  cuit: string | null;
  ivaCondition: string | null;
  email: string | null;
  fiscalDocumentType: "CUIT" | "DNI" | null;
  fiscalDocumentNumber: string | null;
}

export interface ClientActionResult<T = undefined> {
  success: boolean;
  data?: T;
  client?: ClientListItem;
  error?: string;
  code?: ErrorCode | "UNAUTHORIZED" | "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "DATABASE" | "API_ERROR";
}

export interface ClientListPage {
  clients: ClientListItem[];
  nextCursor: string | null;
  hasMore: boolean;
  total?: number;
}

type ApiClient = {
  id: string;
  name: string;
  address: string | null;
  cell_phone: string | null;
  cuit: string | null;
  iva_condition: string | null;
  fiscal_document_type: "CUIT" | "DNI" | null;
  fiscal_document_number: string | null;
  email: string | null;
  balance: string;
  date: string;
  last_update: string;
};

type ApiPage<T> = {
  data: T[];
  page: {
    next_cursor: string | null;
    has_more: boolean;
    limit: number;
  };
};

const clientPageSchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    cursor: z.string().regex(/^[A-Za-z0-9_-]+$/, "Cursor inválido").optional(),
    limit: z.number().int().min(1).max(50).default(25),
  })
  .strict();

const validationError = <T = undefined>(error: z.ZodError): ClientActionResult<T> => ({
  success: false,
  error: error.issues[0]?.message ?? "Datos inválidos",
  code: "VALIDATION",
});

function refreshClients() {
  revalidateTag(CACHE_TAGS.CLIENTS, "max");
  revalidatePath("/clients");
}

function mapClient(client: ApiClient): ClientListItem {
  return {
    id: client.id,
    name: client.name,
    address: client.address,
    cellPhone: client.cell_phone,
    cuit: client.cuit,
    ivaCondition: client.iva_condition,
    fiscalDocumentType: client.fiscal_document_type,
    fiscalDocumentNumber: client.fiscal_document_number,
    email: client.email,
    balance: Number(client.balance),
    date: new Date(client.date),
    last_update: new Date(client.last_update),
  };
}

function failure<T = undefined>(error: unknown): ClientActionResult<T> {
  if (error instanceof ApiRequestError) {
    const code: ClientActionResult["code"] =
      error.status === 401
        ? "UNAUTHORIZED"
        : error.status === 404
          ? "NOT_FOUND"
          : error.status === 409
            ? "CONFLICT"
            : error.status === 422
              ? "VALIDATION"
              : "API_ERROR";
    return {
      success: false,
      error: error.message,
      code,
    };
  }
  console.error("Client API operation failed", error);
  return {
    success: false,
    error: "No se pudo completar la operación contra la API.",
    code: "DATABASE",
  };
}

export async function getClients(): Promise<ClientActionResult<ClientListItem[]>> {
  try {
    const clients: ClientListItem[] = [];
    let cursor: string | null = null;
    do {
      const page: ApiPage<ApiClient> = await apiFetch<ApiPage<ApiClient>>(
        `/clients?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      );
      clients.push(...page.data.map(mapClient));
      cursor = page.page.next_cursor;
    } while (cursor);
    return { success: true, data: clients };
  } catch (error) {
    return failure(error);
  }
}

export async function getClientsPage(input?: unknown): Promise<ClientActionResult<ClientListPage>> {
  const parsed = clientPageSchema.safeParse(input ?? {});
  if (!parsed.success) {
    return validationError<ClientListPage>(parsed.error);
  }
  const { search, cursor, limit } = parsed.data;
  const params = new URLSearchParams({ limit: String(limit) });
  if (search?.trim()) params.set("search", search.trim());
  if (cursor) params.set("cursor", cursor);

  try {
    const page: ApiPage<ApiClient> = await apiFetch<ApiPage<ApiClient>>(
      `/clients?${params.toString()}`,
    );
    const clients = page.data.map(mapClient);
    return {
      success: true,
      data: {
        clients,
        nextCursor: page.page.next_cursor,
        hasMore: page.page.has_more,
      },
      clients,
      nextCursor: page.page.next_cursor,
      hasMore: page.page.has_more,
    } as ClientActionResult<ClientListPage>;
  } catch (error) {
    return failure<ClientListPage>(error);
  }
}

export async function createClient(input: unknown): Promise<ClientActionResult<ClientListItem>> {
  const parsed = clientFormSchema.safeParse(input);
  if (!parsed.success) {
    return validationError<ClientListItem>(parsed.error);
  }

  try {
    const client = await apiFetch<ApiClient>("/clients", {
      method: "POST",
      json: {
        name: parsed.data.name,
        address: parsed.data.address,
        cell_phone: parsed.data.cellPhone,
        cuit: parsed.data.cuit,
        iva_condition: parsed.data.ivaCondition,
        email: parsed.data.email,
      },
    });
    refreshClients();
    const mapped = mapClient(client);
    return { success: true, data: mapped, client: mapped };
  } catch (error) {
    return failure<ClientListItem>(error);
  }
}

export async function updateClient(input: unknown): Promise<ClientActionResult<ClientListItem>> {
  const parsed = updateClientSchema.safeParse(input);
  if (!parsed.success) {
    return validationError<ClientListItem>(parsed.error);
  }

  const { id, fiscalDocumentType, fiscalDocumentNumber, ...data } = parsed.data;
  try {
    const client = await apiFetch<ApiClient>(`/clients/${encodeURIComponent(id)}`, {
      method: "PATCH",
      json: {
        name: data.name,
        address: data.address,
        cell_phone: data.cellPhone,
        cuit: data.cuit,
        iva_condition: data.ivaCondition,
        email: data.email,
        ...(fiscalDocumentType !== undefined
          ? { fiscal_document_type: fiscalDocumentType }
          : {}),
        ...(fiscalDocumentNumber !== undefined
          ? { fiscal_document_number: fiscalDocumentNumber }
          : {}),
      },
    });
    refreshClients();
    const mapped = mapClient(client);
    return { success: true, data: mapped, client: mapped };
  } catch (error) {
    return failure<ClientListItem>(error);
  }
}

export async function deleteClient(input: unknown): Promise<ClientActionResult> {
  const parsed = deleteClientSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await apiFetch<void>(`/clients/${encodeURIComponent(parsed.data.id)}`, {
      method: "DELETE",
    });
    refreshClients();
    return { success: true };
  } catch (error) {
    return failure(error);
  }
}

export async function updateClientBalance(
  clientId: string,
  amountToAdd: number,
): Promise<ClientActionResult> {
  if (!clientId || !Number.isFinite(amountToAdd)) {
    return { success: false, error: "Datos de saldo inválidos", code: "VALIDATION" };
  }
  if (amountToAdd === 0) {
    return { success: true };
  }

  try {
    await apiFetch(`/clients/${encodeURIComponent(clientId)}/balance-adjustments`, {
      method: "POST",
      json: {
        amount: amountToAdd.toFixed(2),
        reason: "Ajuste de saldo desde frontend",
      },
    });
    refreshClients();
    return { success: true };
  } catch (error) {
    return failure(error);
  }
}
