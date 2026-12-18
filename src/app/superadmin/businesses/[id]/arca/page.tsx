import { getBusinessArcaData } from "@/actions/arca";
import { ArcaForm } from "@/components/Superadmin/arca-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";
import Link from "next/link";
import { ChevronLeft, ShieldCheck } from "lucide-react";

import { ArcaFieldsSchema } from "@/schemas";
import * as z from "zod";

interface ArcaPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams?: Promise<{ from?: string }>;
}

export default async function ArcaPage({ params, searchParams }: ArcaPageProps) {
  await requireSuperAdminPage();

  const { id } = await params;
  const { from } = (await searchParams) ?? {};
  const backHref =
    from === "admins"
      ? `/superadmin/businesses?open=${encodeURIComponent(id)}`
      : "/superadmin/businesses";
  const [data, businessInfo] = await Promise.all([
    getBusinessArcaData(id),
    apiFetch<{ name: string; slug: string }>(`/admin/businesses/${encodeURIComponent(id)}`).catch(() => null),
  ]);

  if (data.error || !data.success) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <p className="text-destructive font-semibold">{data.error || "Datos no encontrados"}</p>
        <Button asChild variant="outline">
          <Link href={backHref}>
            <ChevronLeft className="w-4 h-4 mr-2" />
            Volver a Negocios
          </Link>
        </Button>
      </div>
    );
  }

  const business = data.success;

  // Ensure data matches the schema type for the form
  const initialData: z.infer<typeof ArcaFieldsSchema> = {
    cuit: business.cuit || "",
    razonSocial: business.razonSocial || "",
    inicioActividades: business.inicioActividades ? new Date(business.inicioActividades) : new Date(),
    condicionIva: business.condicionIva as "MONOTRIBUTO" | "RESPONSABLE_INSCRIPTO",
    cert: business.cert ? "CONFIGURADO" : "",
    key: business.key ? "CONFIGURADO" : "",
    ptoVenta: business.ptoVenta || [],
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" title="Volver a negocios">
            <Link href={backHref}>
              <ChevronLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Configuración fiscal</p>
            <h1 className="text-2xl font-black tracking-tight">ARCA</h1>
            <p className="text-sm text-muted-foreground">
              {businessInfo?.name || "Negocio"}{businessInfo?.slug ? ` · ${businessInfo.slug}` : ""}
            </p>
          </div>
        </div>
      </header>

      <ArcaForm businessId={id} initialData={initialData} />
    </div>
  );
}
