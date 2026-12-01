"use server";

import { auth } from "@/auth";
import { revalidateTag } from "next/cache";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireFeature } from "@/lib/auth-gates";

interface LedgerProductInput {
  id: string;
  code: string;
  description: string;
  price: number;
  salePrice: number;
  amount: number;
}

interface CreateLedgerInput {
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  products: LedgerProductInput[];
}

interface LedgerAccount {
  id: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  productsAccount: {
    id: string;
    code: string;
    description: string;
    price: number;
    salePrice: number;
    amount: number;
    date: Date;
  }[];
  total: number;
  date: Date;
  last_update: Date;
  status: string;
}

type ApiPageMeta = {
  next_cursor: string | null;
  has_more: boolean;
  limit: number;
};

type ApiPage<T> = {
  data: T[];
  page: ApiPageMeta;
};

type ApiClient = {
  id: string;
  name: string;
  email: string | null;
  cell_phone: string | null;
};

type ApiProduct = {
  id: string;
  price: string;
};

type ApiUnpaidOrderSummary = {
  id: string;
  date: string;
  total: string;
  status: string;
  paid_status: string;
  client_id: string | null;
  client_name: string | null;
  client_balance: string | null;
  notes: string | null;
  items_count: number;
};

type ApiUnpaidOrderItem = {
  id: string;
  product_id: string | null;
  code: string | null;
  description: string | null;
  price: string;
  quantity: string;
  sub_total: string;
};

type ApiUnpaidOrder = ApiUnpaidOrderSummary & {
  items: ApiUnpaidOrderItem[];
};

type ApiOrderRef = {
  id: string;
};

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  do {
    const separator = path.includes("?") ? "&" : "?";
    const page: ApiPage<T> = await apiFetch<ApiPage<T>>(
      `${path}${separator}limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    );
    items.push(...page.data);
    cursor = page.page.next_cursor;
  } while (cursor);
  return items;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

async function findClientByName(name: string): Promise<ApiClient | null> {
  const clients = await fetchAllPages<ApiClient>(
    `/clients?search=${encodeURIComponent(name)}`,
  );
  return clients.find((client) => client.name === name) ?? null;
}

export const createLedgerAccountAction = async (input: CreateLedgerInput) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return { error: "No autorizado" };

  const featureCheck = await requireFeature("hasClientLedger");
  if (!featureCheck.success) {
    return { error: featureCheck.error || "Esta funcionalidad no está disponible en tu plan actual." };
  }

  const clientName = input.clientName?.trim();
  if (!clientName) return { error: "El nombre del cliente es obligatorio" };
  if (input.products.length === 0) {
    return { error: "La cuenta debe incluir al menos un producto" };
  }

  try {
    let client = await findClientByName(clientName);
    if (!client) {
      client = await apiFetch<ApiClient>("/clients", {
        method: "POST",
        json: {
          name: clientName,
          email: input.clientEmail || null,
          cell_phone: input.clientPhone || null,
        },
      });
    }

    const order = await apiFetch<ApiOrderRef>("/unpaid-orders", {
      method: "POST",
      json: {
        client_id: client.id,
        items: input.products.map((product) => ({
          product_id: product.id,
          quantity: product.amount,
        })),
        seller: session.user?.email || null,
      },
    });

    revalidateTag(CACHE_TAGS.STOCK, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.CLIENTS, "max");
    return { success: true, orderId: order.id };
  } catch (error) {
    console.error("Error creating ledger account:", error);
    return { error: apiErrorMessage(error, "Error al crear cuenta corriente") };
  }
};

export const getLedgerAccountsAction = async (): Promise<LedgerAccount[]> => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return [];

  try {
    const summaries = await fetchAllPages<ApiUnpaidOrderSummary>(
      "/unpaid-orders?status=all",
    );
    // The legacy ledger listed only consignment orders. The FastAPI contract
    // cannot create that status, so the unified model is every unpaid order.
    const accounts = summaries.filter((order) => order.paid_status === "inpago");
    if (accounts.length === 0) return [];

    const detailResults = await Promise.allSettled(
      accounts.map((account) =>
        apiFetch<ApiUnpaidOrder>(`/unpaid-orders/${encodeURIComponent(account.id)}`),
      ),
    );
    // A row deleted between the list and detail reads must not blank the view.
    const details = detailResults.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    if (details.length === 0) return [];

    const clientIds = [
      ...new Set(details.flatMap((order) => (order.client_id ? [order.client_id] : []))),
    ];
    const clientEntries = await Promise.all(
      clientIds.map(async (clientId) => {
        try {
          return [clientId, await apiFetch<ApiClient>(`/clients/${encodeURIComponent(clientId)}`)] as const;
        } catch {
          return [clientId, null] as const;
        }
      }),
    );
    const clientsById = new Map(clientEntries);

    const productIds = [
      ...new Set(
        details.flatMap((order) =>
          order.items.flatMap((item) => (item.product_id ? [item.product_id] : [])),
        ),
      ),
    ];
    const productPrices = new Map<string, number>();
    for (const ids of chunk(productIds, 100)) {
      try {
        const page = await apiFetch<ApiPage<ApiProduct>>(
          `/products?ids=${encodeURIComponent(ids.join(","))}&limit=100`,
        );
        for (const product of page.data) {
          productPrices.set(product.id, Number(product.price));
        }
      } catch {
        // Missing catalog data keeps the legacy cost fallback at 0.
      }
    }

    return details.map((order) => {
      const client = order.client_id ? clientsById.get(order.client_id) ?? null : null;
      return {
        id: order.id,
        clientName: client?.name || order.client_name || "Sin nombre",
        clientEmail: client?.email || "",
        clientPhone: client?.cell_phone || "",
        productsAccount: order.items.map((item) => ({
          id: item.product_id || item.id,
          code: item.code || "",
          description: item.description || "",
          // The unpaid-order item DTO omits the historical cost snapshot; use
          // the current catalog cost when the product still exists.
          price: item.product_id ? productPrices.get(item.product_id) ?? 0 : 0,
          salePrice: Number(item.price),
          amount: Number(item.quantity),
          // The DTO omits addedAt; the order date is the closest available.
          date: new Date(order.date),
        })),
        total: Number(order.total),
        date: new Date(order.date),
        last_update: new Date(order.date),
        status: order.paid_status,
      };
    });
  } catch (error) {
    console.error("Error fetching ledger accounts:", error);
    return [];
  }
};

export const addProductsToLedgerAction = async (
  orderId: string,
  products: LedgerProductInput[],
) => {
  const session = await auth();
  const businessId = session?.user?.businessId;
  if (!businessId) return { error: "No autorizado" };

  const featureCheck = await requireFeature("hasClientLedger");
  if (!featureCheck.success) {
    return { error: featureCheck.error || "Esta funcionalidad no está disponible en tu plan actual." };
  }

  if (products.length === 0) return { success: true };

  try {
    await apiFetch<ApiUnpaidOrder>(`/unpaid-orders/${encodeURIComponent(orderId)}/items`, {
      method: "POST",
      json: {
        items: products.map((product) => ({
          product_id: product.id,
          quantity: product.amount,
        })),
      },
    });

    revalidateTag(CACHE_TAGS.STOCK, "max");
    revalidateTag(CACHE_TAGS.ORDERS, "max");
    revalidateTag(CACHE_TAGS.CLIENTS, "max");
    return { success: true };
  } catch (error) {
    console.error("Error adding products to ledger:", error);
    return { error: apiErrorMessage(error, "Error al añadir productos a la cuenta") };
  }
};
