import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";

type ApiBusiness = {
  id: string;
  name: string;
  slug: string;
  account_status: string;
  plan_name: string | null;
  owner_name: string | null;
  owner_email: string | null;
  billed_total: string;
  arca_configured: boolean;
  created_at: string;
};

const money = (value: string) =>
  `$${Number(value).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default async function BusinessesPage() {
  await requireSuperAdminPage();
  const businesses = await apiFetch<ApiBusiness[]>("/admin/businesses");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">SaaS</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Negocios</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Datos de cuenta, facturación total y estado de ARCA. No se muestran ventas ni operación del negocio.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cuentas</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Negocio</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Dueño</TableHead>
                <TableHead>Total facturado</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>ARCA</TableHead>
                <TableHead>Creado</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {businesses.map((business) => (
                <TableRow key={business.id}>
                  <TableCell>
                    <div className="font-semibold">{business.name}</div>
                    <div className="text-xs text-muted-foreground">{business.slug}</div>
                  </TableCell>
                  <TableCell className="max-w-[140px] truncate font-mono text-xs" title={business.id}>
                    {business.id}
                  </TableCell>
                  <TableCell>{business.owner_email || business.owner_name || "Sin dueño"}</TableCell>
                  <TableCell className="font-semibold tabular-nums">{money(business.billed_total)}</TableCell>
                  <TableCell>{business.plan_name || "Fallback"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{business.account_status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={business.arca_configured ? "default" : "secondary"}
                      className={business.arca_configured ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300" : ""}
                    >
                      {business.arca_configured ? "Configurado" : "Pendiente"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(business.created_at).toLocaleDateString("es-AR")}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/superadmin/businesses/${business.id}/arca`}>ARCA</Link>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/superadmin/businesses/${business.id}/features`}>Plan y funciones</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
