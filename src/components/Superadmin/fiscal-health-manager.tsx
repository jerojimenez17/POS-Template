"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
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
import { SuperadminPageHeader } from "@/components/Superadmin/superadmin-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

const stateStripeClass: Record<FiscalHealthState, string> = {
  OK: "bg-emerald-500",
  ATENCION: "bg-amber-500",
  CRITICO: "bg-rose-500",
  SIN_DATOS: "bg-muted-foreground/40",
};

const stateCardClass: Record<FiscalHealthState, string> = {
  OK: "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30",
  ATENCION: "border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30",
  CRITICO: "border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30",
  SIN_DATOS: "border-border bg-muted/30",
};

function issuanceStatusClass(status: string): string {
  const normalized = status.toUpperCase();
  if (["AUTHORIZED", "APPROVED", "RECONCILED", "SUCCESS"].includes(normalized)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
  }
  if (["FAILED", "ERROR", "REJECTED"].includes(normalized)) {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300";
  }
  if (["PENDING", "UNKNOWN", "PROCESSING"].includes(normalized)) {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
  }
  return "border-border bg-muted/30 text-muted-foreground";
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
      <SuperadminPageHeader
        eyebrow="Operación fiscal"
        title="Salud fiscal"
        description="Estado operativo de ARCA por negocio: emisiones pendientes o inciertas, última emisión, último error seguro y configuración fiscal."
        actions={
          <Badge variant="outline" className="border-border bg-background/80 text-xs font-medium text-muted-foreground">
            Actualizado: {formatDate(checkedAt)}
          </Badge>
        }
      />

      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100">
        <p className="font-semibold">Qué muestra esta vista</p>
        <p className="mt-1 text-sky-800/90 dark:text-sky-200/90">
          No es facturación ni un log de usuarios: sirve para detectar negocios con emisiones ARCA trabadas, inciertas o con errores recientes, ver el último comprobante y reconciliar emisiones pendientes. Los errores se muestran como códigos seguros, sin certificados ni claves.
        </p>
      </div>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applyFilters();
                }}
                placeholder="Buscar negocio"
                className="pl-9"
                disabled={loading}
              />
            </div>
            <Select
              value={stateFilter}
              onValueChange={(value) => {
                const next = value as StateFilter;
                setStateFilter(next);
                void fetchPage(1, next, search);
              }}
              disabled={loading}
            >
              <SelectTrigger className="w-[180px]" aria-label="Filtrar por estado fiscal">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los estados</SelectItem>
                <SelectItem value="CRITICO">Crítico</SelectItem>
                <SelectItem value="ATENCION">Atención</SelectItem>
                <SelectItem value="OK">OK</SelectItem>
                <SelectItem value="SIN_DATOS">Sin datos</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="button" onClick={applyFilters} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Buscar
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {error ? (
            <div className="mx-6 mt-6 flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span className="text-destructive">{error}</span>
              <Button variant="outline" size="sm" onClick={() => void fetchPage(page)} disabled={loading}>
                <RefreshCw className="mr-2 h-4 w-4" /> Reintentar
              </Button>
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Negocio</TableHead>
                <TableHead>Estado fiscal</TableHead>
                <TableHead className="text-right">Pendientes</TableHead>
                <TableHead>Última emisión</TableHead>
                <TableHead>ARCA</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    No hay negocios para este filtro.
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((item) => (
                  <TableRow
                    key={item.business_id}
                    className="cursor-pointer hover:bg-muted/40"
                    title="Abrir detalle fiscal"
                    aria-label={`Abrir detalle fiscal de ${item.business_name}`}
                    tabIndex={0}
                    onClick={() => !detailLoading && openDetail(item.business_id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        if (!detailLoading) openDetail(item.business_id);
                      }
                    }}
                  >
                    <TableCell className="relative pl-5">
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute bottom-1 left-1.5 top-1 w-1.5 rounded-full ${stateStripeClass[item.state]}`}
                      />
                      <div className="font-semibold">{item.business_name}</div>
                      <div className="text-xs text-muted-foreground">{item.slug}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-[340px] flex-col items-start gap-1">
                        <FiscalHealthBadge state={item.state} />
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          {item.reason}
                        </span>
                        {item.last_error?.error_code ? (
                          <Badge
                            variant="outline"
                            className="border-rose-200 bg-rose-50 font-mono text-[11px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                          >
                            {item.last_error.error_code}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {item.pending_count > 0 ? (
                        <Badge
                          variant="outline"
                          className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                        >
                          {item.pending_count}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">0</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{issuanceLabel(item.last_issuance)}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(item.last_issuance?.updated_at ?? null)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          item.arca_configured
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                            : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                        }
                      >
                        {item.arca_configured ? "Configurado" : "Pendiente"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>

          <div className="flex items-center justify-between border-t border-border px-6 py-3 text-sm">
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detailHealth?.business_name ?? "Detalle fiscal"}</DialogTitle>
            <DialogDescription>{detailHealth?.slug ?? "Revisando emisiones fiscales."}</DialogDescription>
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
            <div className="space-y-5">
              <div className="grid gap-4 py-2 sm:grid-cols-2">
                <div className={`rounded-lg border p-3 text-sm ${stateCardClass[detailHealth.state]}`}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado fiscal</p>
                  <div className="mt-1">
                    <FiscalHealthBadge state={detailHealth.state} />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{detailHealth.reason}</p>
                </div>
                <div
                  className={
                    detailHealth.pending_count > 0
                      ? "rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30"
                      : "rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/30"
                  }
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pendientes</p>
                  <p className="mt-1 text-lg font-bold">{detailHealth.pending_count}</p>
                  <p className="text-xs text-muted-foreground">Emisiones a reconciliar</p>
                </div>
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-sm dark:border-blue-900/60 dark:bg-blue-950/30">
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">Último éxito</p>
                  <p className="mt-1 font-semibold text-blue-800 dark:text-blue-200">
                    {formatDate(detailHealth.last_success_at)}
                  </p>
                </div>
                <div
                  className={
                    detailHealth.arca_configured
                      ? "rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/30"
                      : "rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30"
                  }
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">ARCA</p>
                  <Badge
                    variant="outline"
                    className={
                      detailHealth.arca_configured
                        ? "mt-1 border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                        : "mt-1 border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                    }
                  >
                    {detailHealth.arca_configured ? "Configurado" : "Pendiente"}
                  </Badge>
                </div>
              </div>

              {detailHealth.last_error?.error_code ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-sm dark:border-rose-900/60 dark:bg-rose-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                      Último error seguro
                    </p>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(detailHealth.last_error.updated_at)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {detailHealth.last_error.error_code}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Emisión #{detailHealth.last_error.number ?? "—"} · {detailHealth.last_error.kind} · total{" "}
                    {detailHealth.last_error.total ?? "—"}
                  </p>
                </div>
              ) : null}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Emisiones recientes</h3>
                  <Badge variant="outline" className="border-border bg-muted/30 text-xs text-muted-foreground">
                    {detailIssuances?.total ?? 0} en total
                  </Badge>
                </div>

                {detailIssuances?.items.length ? (
                  <>
                    <div className="space-y-2">
                      {detailIssuances.items.map((issuance) => (
                        <div
                          key={issuance.id}
                          className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              #{issuance.number ?? "—"} · {issuance.kind}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Punto de venta {issuance.point_of_sale ?? "—"} · {formatDate(issuance.updated_at)}
                            </p>
                            {issuance.error_code ? (
                              <Badge
                                variant="outline"
                                className="mt-1 border-rose-200 bg-rose-50 font-mono text-[11px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                              >
                                {issuance.error_code}
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <span className="text-sm font-semibold tabular-nums">{issuance.total ?? "—"}</span>
                            <Badge variant="outline" className={issuanceStatusClass(issuance.status)}>
                              {issuance.status}
                            </Badge>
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
                          </div>
                        </div>
                      ))}
                    </div>
                    {Math.ceil(detailIssuances.total / detailIssuances.page_size) > 1 ? (
                      <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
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
                  </>
                ) : (
                  <p className="rounded-lg border border-border py-8 text-center text-sm text-muted-foreground">
                    Este negocio no tiene emisiones fiscales.
                  </p>
                )}
              </div>
            </div>
          ) : null}

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <Button
              asChild
              variant="outline"
              className="border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 hover:text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300"
            >
              <Link href={`/superadmin/businesses/${detailBusinessId}/arca`}>
                <ShieldCheck className="mr-2 h-4 w-4" /> Configurar ARCA
              </Link>
            </Button>
            <Button variant="outline" className="min-w-24" onClick={() => setDetailBusinessId(null)}>Cerrar</Button>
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
