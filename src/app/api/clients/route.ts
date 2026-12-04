import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { apiFetch } from "@/lib/api/client";

type ApiClient = {
  id: string;
  name: string;
  cell_phone: string | null;
  address: string | null;
  cuit: string | null;
  iva_condition: string | null;
  email: string | null;
  balance: string;
  date: string;
  last_update: string;
};

type ApiPage<T> = {
  data: T[];
  page: { next_cursor: string | null; has_more: boolean; limit: number };
};

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.businessId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const clients: ApiClient[] = [];
    let cursor: string | null = null;
    do {
      const query = new URLSearchParams({ limit: "100" });
      if (cursor) query.set("cursor", cursor);
      const page = await apiFetch<ApiPage<ApiClient>>(`/clients?${query.toString()}`);
      clients.push(...page.data);
      cursor = page.page.next_cursor;
      if (!page.page.has_more) break;
    } while (cursor);

    return NextResponse.json({
      clients: clients.map((client) => ({
        id: client.id,
        name: client.name,
        cellPhone: client.cell_phone,
        address: client.address,
        cuit: client.cuit,
        ivaCondition: client.iva_condition,
        email: client.email,
        balance: Number(client.balance),
        date: new Date(client.date),
        last_update: new Date(client.last_update),
      })),
    });
  } catch (error) {
    console.error("Error fetching clients:", error);
    return NextResponse.json(
      { error: "Error al obtener clientes" },
      { status: 500 },
    );
  }
}
