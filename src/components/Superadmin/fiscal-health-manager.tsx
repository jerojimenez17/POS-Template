"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Activity, Eye, Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  getBusinessFiscalHealthAction,
  getBusinessFiscalIssuancesAction,
  getFiscalHealthAction,
  reconcileFiscalIssuanceAction,
  type BusinessFiscalHealth,
  type FiscalHealthPage,
  type FiscalHealthState,
  type FiscalIssuanceAdmin,
  type FiscalIssuancePage,
} from "@/actions/fiscal-health";
import { FiscalHealthBadge } from "@/components/Superadmin/fiscal-health-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type StateFilter = FiscalHealthState | "ALL";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

function issuanceLabel(issuance: FiscalIssuanceAdmin | null): string {
  if (!issuance) return "Sin emisiones";
  const number = issuance.number ?? "—";
  return `#${number} · ${issuance.status}`;
}

export function FiscalHealthManager({
  initialData,
  initialError,
}: {
  initialData: FiscalHealthPage;
  initialError?: string | null;
}) {
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("ALL");
  const [page, setPage] = useState(initialData.page);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [detailBusinessId, setDetailBusinessId] = useState<string | null>(null);
  const [detailHealth, setDetailHealth] = useState<BusinessFiscalHealth | null>(null);
  const [detailIssuances, setDetailIssuances] = useState<FiscalIssuancePage | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailPage, setDetailPage] = useState(1);
  const [confirm, setConfirm] = useState<{
    businessId: string;
    businessName: string;
    issuance: FiscalIssuanceAdmin;
  } | null>(null);
  const [reconciling, setReconciling] = useState<string | null>(null);
  const reconcilingRef = useRef(false);

  const fetchPage = async (nextPage: number, nextState: StateFilter = stateFilter, nextSearch = search) => {
    setLoading(true);
    setError(null);
    const result = await getFiscalHealthAction({
      search: nextSearch.trim() || undefined,
      state: nextState === "ALL" ? undefined : nextState,
      page: nextPage,
      pageSize: data.page_size,
    });
    if (result.success) {
      setData(result.data);
      setPage(nextPage);
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  const applyFilters = () => {
    void fetchPage(1, stateFilter, search);
  };

  const reloadDetail = async (businessId: string, page = detailPage) => {
    setDetailLoading(true);
    setDetailError(null);
    const [health, issuances] = await Promise.all([
      getBusinessFiscalHealthAction(businessId),
      getBusinessFiscalIssuancesAction(businessId, { page, pageSize: 25 }),
    ]);
    if (health.success) setDetailHealth(health.data);
    else setDetailError(health.error);
    if (issuances.success) {
      setDetailIssuances(issuances.data);
      setDetailPage(page);
    } else {
      setDetailError((current) => current ?? issuances.error);
    }
    setDetailLoading(false);
  };

  const openDetail = (businessId: string) => {
    setDetailBusinessId(businessId);
    setDetailHealth(null);
    setDetailIssuances(null);
    setDetailPage(1);
    void reloadDetail(businessId, 1);
  };

  const submitReconciliation = async () => {
    if (!confirm || reconcilingRef.current) return;
    reconcilingRef.current = true;
    setReconciling(confirm.issuance.id);
    try {
      const result = await reconcileFiscalIssuanceAction(confirm.businessId, confirm.issuance.id);
      if (result.success) {
        toast.success("Emisión reconciliada");
        setConfirm(null);
        await fetchPage(page);
        if (detailBusinessId) await reloadDetail(detailBusinessId, detailPage);
      } else {
        toast.error(result.error);
      }
    } finally {
      reconcilingRef.current = false;
      setReconciling(null);
    }
  };

  const maxPage = Math.max(1, Math.ceil(data.total / data.page_size));
  const checkedAt = data.items[0]?.checked_at ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Operación fiscal</p>
            <h1 className="text-2xl font-black tracking-tight">Salud fiscal</h1>
            <p className="text-sm text-muted-foreground">
              Estado ARCA por negocio, última emisión y errores seguros.
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Actualizado: {formatDate(checkedAt)}</p>
      </header>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Negocios</CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applyFilters();
                }}
                placeholder="Buscar negocio"
                className="pl-8 sm:w-64"
                disabled={loading}
              />
            </div>
            <select
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              value={stateFilter}
              onChange={(event) => {
                const next = event.target.value as StateFilter;
                setStateFilter(next);
                void fetchPage(1, next, search);
              }}
              disabled={loading}
              aria-label="Filtrar por estado fiscal"
            >
              <option value="ALL">Todos los estados</option>
              <option value="CRITICO">Crítico</option>
              <option value="ATENCION">Atención</option>
              <option value="OK">OK</option>
              <option value="SIN_DATOS">Sin datos</option>
            </select>
            <Button type="button" onClick={applyFilters} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Buscar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span className="text-destructive">{error}</span>
              <Button variant="outline" size="sm" onClick={() => void fetchPage(page)} disabled={loading}>
                <RefreshCw className="mr-2 h-4 w-4" /> Reintentar
              </Button>
            </div>
          ) : null}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Negocio</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Pendientes</TableHead>
                <TableHead>Última emisión</TableHead>
                <TableHead>Último error</TableHead>
                <TableHead>ARCA</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No hay negocios para este filtro.
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((item) => (
                  <TableRow key={item.business_id}>
                    <TableCell>
                      <div className="font-semibold">{item.business_name}</div>
                      <div className="text-xs text-muted-foreground">{item.slug}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <FiscalHealthBadge state={item.state} />
                        <span className="max-w-[220px] text-xs text-muted-foreground">{item.reason}</span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">{item.pending_count}</TableCell>
                    <TableCell>
                      <div className="text-sm">{issuanceLabel(item.last_issuance)}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(item.last_issuance?.updated_at ?? null)}
                      </div>
                    </TableCell>
                    <TableCell>
                      {item.last_error?.error_code ? (
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {item.last_error.error_code}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin error reciente</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.arca_configured ? "default" : "secondary"}>
                        {item.arca_configured ? "Configurado" : "Pendiente"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDetail(item.business_id)}
                        disabled={detailLoading}
                      >
                        <Eye className="mr-2 h-4 w-4" /> Ver detalle
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {data.total} negocio{data.total === 1 ? "" : "s"} · página {page} de {maxPage}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void fetchPage(page - 1)}
                disabled={loading || page <= 1}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void fetchPage(page + 1)}
                disabled={loading || page >= maxPage}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!detailBusinessId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailBusinessId(null);
            setDetailHealth(null);
            setDetailIssuances(null);
            setDetailError(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{detailHealth?.business_name ?? "Detalle fiscal"}</DialogTitle>
            <DialogDescription>
              {detailHealth?.slug ? `${detailHealth.slug} · ` : ""}
              {detailHealth?.reason ?? "Revisando emisiones fiscales."}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Cargando detalle fiscal...</p>
          ) : detailError ? (
            <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <span className="text-destructive">{detailError}</span>
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => detailBusinessId && void reloadDetail(detailBusinessId)}
              >
                <RefreshCw className="mr-2 h-4 w-4" /> Reintentar
              </Button>
            </div>
          ) : detailHealth ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Estado</p>
                  <div className="mt-1"><FiscalHealthBadge state={detailHealth.state} /></div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Pendientes</p>
                  <p className="mt-1 font-semibold">{detailHealth.pending_count}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Último éxito</p>
                  <p className="mt-1 text-sm">{formatDate(detailHealth.last_success_at)}</p>
                </div>
              </div>

              {detailIssuances?.items.length ? (
                <div className="rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Emisión</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Número</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Error seguro</TableHead>
                        <TableHead>Actualizado</TableHead>
                        <TableHead className="text-right">Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailIssuances.items.map((issuance) => (
                        <TableRow key={issuance.id}>
                          <TableCell className="text-xs">
                            {issuance.kind}
                            <div className="text-muted-foreground">{issuance.point_of_sale ?? "—"}</div>
                          </TableCell>
                          <TableCell><Badge variant="outline">{issuance.status}</Badge></TableCell>
                          <TableCell className="tabular-nums">{issuance.number ?? "—"}</TableCell>
                          <TableCell className="tabular-nums">{issuance.total ?? "—"}</TableCell>
                          <TableCell className="font-mono text-xs">{issuance.error_code ?? "—"}</TableCell>
                          <TableCell className="text-xs">{formatDate(issuance.updated_at)}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!issuance.reconcile_available || !!reconciling}
                              onClick={() => setConfirm({
                                businessId: detailHealth.business_id,
                                businessName: detailHealth.business_name,
                                issuance,
                              })}
                            >
                              {reconciling === issuance.id ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : null}
                              Reconciliar
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {Math.ceil(detailIssuances.total / detailIssuances.page_size) > 1 ? (
                    <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs">
                      <span className="text-muted-foreground">
                        {detailIssuances.total} emisiones · página {detailIssuances.page} de{" "}
                        {Math.ceil(detailIssuances.total / detailIssuances.page_size)}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={detailLoading || detailIssuances.page <= 1}
                          onClick={() => detailBusinessId && void reloadDetail(detailBusinessId, detailIssuances.page - 1)}
                        >
                          Anterior
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            detailLoading
                            || detailIssuances.page >= Math.ceil(detailIssuances.total / detailIssuances.page_size)
                          }
                          onClick={() => detailBusinessId && void reloadDetail(detailBusinessId, detailIssuances.page + 1)}
                        >
                          Siguiente
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-lg border border-border py-8 text-center text-sm text-muted-foreground">
                  Este negocio no tiene emisiones fiscales.
                </p>
              )}
            </div>
          ) : null}

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <Button asChild variant="outline">
              <Link href={`/superadmin/businesses/${detailBusinessId}/arca`}>
                <ShieldCheck className="mr-2 h-4 w-4" /> Configurar ARCA
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setDetailBusinessId(null)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reconciliar emisión</DialogTitle>
            <DialogDescription>
              Se consultará AFIP para recuperar la autorización de {confirm?.businessName}. No se emite un
              comprobante nuevo.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border p-3 text-sm">
            <p className="font-semibold">#{confirm?.issuance.number ?? "—"} · {confirm?.issuance.status}</p>
            <p className="text-xs text-muted-foreground">
              Punto de venta {confirm?.issuance.point_of_sale ?? "—"} · {formatDate(confirm?.issuance.updated_at ?? null)}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)} disabled={!!reconciling}>
              Cancelar
            </Button>
            <Button onClick={() => void submitReconciliation()} disabled={!!reconciling}>
              {reconciling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Reconciliar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
