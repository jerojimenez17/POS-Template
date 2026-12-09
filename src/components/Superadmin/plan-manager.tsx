"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  Edit2,
  Loader2,
  Power,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createPlanAction,
  deactivatePlanAction,
  getFeatureCatalogAction,
  getPlansAction,
  updatePlanAction,
  type FeatureCatalog,
  type PlanInput,
  type PlanRecord,
} from "@/actions/plans";

const emptyPlan = (catalog: FeatureCatalog): PlanInput => ({
  name: "",
  description: "",
  features: Object.fromEntries(catalog.features.map((feature) => [feature.key, Boolean(feature.default)])),
  limits: Object.fromEntries(catalog.limits.map((limit) => [limit.key, Number(limit.default) || 0])),
  is_active: true,
  is_default: false,
  display_order: 0,
});

function planFromRecord(plan: PlanRecord, catalog: FeatureCatalog): PlanInput {
  const features = (plan.features ?? {}) as Record<string, unknown>;
  const limits = (plan.limits ?? {}) as Record<string, unknown>;

  return {
    name: plan.name,
    description: plan.description ?? "",
    features: Object.fromEntries(
      catalog.features.map((feature) => [
        feature.key,
        typeof features[feature.key] === "boolean" ? features[feature.key] : Boolean(feature.default),
      ]),
    ) as Record<string, boolean>,
    limits: Object.fromEntries(
      catalog.limits.map((limit) => [
        limit.key,
        typeof limits[limit.key] === "number" ? limits[limit.key] : Number(limit.default) || 0,
      ]),
    ) as Record<string, number>,
    is_active: plan.is_active,
    is_default: plan.is_default,
    display_order: plan.display_order,
  };
}

const featureCount = (plan: PlanRecord, catalog: FeatureCatalog) =>
  catalog.features.filter((feature) => Boolean(plan.features?.[feature.key])).length;

export function PlanManager({
  initialPlans,
  catalog,
}: {
  initialPlans: PlanRecord[];
  catalog: FeatureCatalog;
}) {
  const router = useRouter();
  const [plans, setPlans] = useState(initialPlans);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selected, setSelected] = useState<PlanRecord | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PlanRecord | null>(null);
  const [form, setForm] = useState<PlanInput>(() => emptyPlan(catalog));
  const [isPending, startTransition] = useTransition();

  const visiblePlans = useMemo(() => {
    const term = search.trim().toLowerCase();
    return plans.filter((plan) => {
      const matchesTerm =
        !term || `${plan.name} ${plan.description ?? ""}`.toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" ? plan.is_active : !plan.is_active);
      return matchesTerm && matchesStatus;
    });
  }, [plans, search, statusFilter]);

  const reload = async () => {
    const result = await getPlansAction();
    if (result.success) setPlans(result.data);
  };

  const reloadCatalog = async () => {
    const result = await getFeatureCatalogAction();
    return result.success ? result.data : catalog;
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyPlan(catalog));
    setDialogOpen(true);
  };

  const openEdit = (plan: PlanRecord) => {
    setEditing(plan);
    setForm(planFromRecord(plan, catalog));
    setDialogOpen(true);
  };

  const save = () => {
    startTransition(async () => {
      const latestCatalog = await reloadCatalog();
      const result = editing
        ? await updatePlanAction(editing.id, form)
        : await createPlanAction(form);

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(editing ? "Plan actualizado" : "Plan creado");
      setDialogOpen(false);
      setSelected(null);
      await reload();
      router.refresh();
      if (latestCatalog) {
        // The catalog is intentionally refreshed from the API so new
        // feature keys can appear without redeploying the frontend.
        setForm(emptyPlan(latestCatalog));
      }
    });
  };

  const deactivate = (plan: PlanRecord) => {
    if (!window.confirm(`¿Desactivar el plan ${plan.name}? No se borrará ningún dato.`)) return;

    startTransition(async () => {
      const result = await deactivatePlanAction(plan.id);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Plan desactivado");
      setSelected(null);
      await reload();
      router.refresh();
    });
  };

  const setFeature = (key: string, value: boolean) => {
    setForm((current) => ({
      ...current,
      features: { ...current.features, [key]: value },
    }));
  };

  const setLimit = (key: string, value: number) => {
    setForm((current) => ({
      ...current,
      limits: { ...current.limits, [key]: Math.max(0, value) },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Administración</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Planes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alta, modificación y desactivación. Los planes nunca se eliminan físicamente.
          </p>
        </div>
        <Button onClick={openCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" /> Nuevo plan
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar plan por nombre o descripción..."
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="ALL">Todos los estados</option>
          <option value="ACTIVE">Activos</option>
          <option value="INACTIVE">Inactivos</option>
        </select>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Funciones</TableHead>
                <TableHead>Negocios</TableHead>
                <TableHead>Usuarios</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiblePlans.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No hay planes que coincidan con la búsqueda.
                  </TableCell>
                </TableRow>
              ) : visiblePlans.map((plan) => (
                <TableRow
                  key={plan.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelected(plan)}
                >
                  <TableCell>
                    <div className="flex items-center gap-2 font-semibold">
                      {plan.name}
                      {plan.is_custom && <Badge variant="outline">Custom</Badge>}
                    </div>
                    <div className="max-w-[260px] truncate text-xs text-muted-foreground">
                      {plan.description || "Sin descripción"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{featureCount(plan, catalog)} de {catalog.features.length} activas</span>
                  </TableCell>
                  <TableCell className="tabular-nums">{plan.businesses_count}</TableCell>
                  <TableCell className="tabular-nums">{plan.users_count}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={plan.is_active ? "default" : "secondary"} className={plan.is_active ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300" : ""}>
                        {plan.is_active ? "Activo" : "Inactivo"}
                      </Badge>
                      {plan.is_default && (
                        <Badge variant="outline" className="border-blue-200 text-blue-700 dark:border-blue-800 dark:text-blue-300">
                          <ShieldCheck className="mr-1 h-3 w-3" /> Default
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(event) => {
                          event.stopPropagation();
                          openEdit(plan);
                        }}
                        disabled={isPending}
                        title="Editar plan"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(event) => {
                          event.stopPropagation();
                          deactivate(plan);
                        }}
                        disabled={isPending || !plan.is_active || plan.is_default}
                        title={plan.is_default ? "El plan default no se puede desactivar" : "Desactivar plan"}
                      >
                        <Power className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  {selected?.name}
                  {selected?.is_custom && <Badge variant="outline">Custom</Badge>}
                </DialogTitle>
                <DialogDescription>{selected?.description || "Sin descripción"}</DialogDescription>
              </div>
              <div className="flex gap-2">
                <Badge variant={selected?.is_active ? "default" : "secondary"}>
                  {selected?.is_active ? "Activo" : "Inactivo"}
                </Badge>
                {selected?.is_default && <Badge variant="outline">Default</Badge>}
              </div>
            </div>
          </DialogHeader>
          {selected && (
            <div className="grid gap-6 py-2 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-sm font-bold">Funcionalidades</h3>
                <div className="space-y-2 text-sm">
                  {catalog.features.map((feature) => (
                    <div key={feature.key} className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">{feature.label}</span>
                      <Badge variant={selected.features?.[feature.key] ? "default" : "secondary"}>
                        {selected.features?.[feature.key] ? "Incluida" : "No incluida"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-bold">Límites y uso</h3>
                <div className="space-y-2 text-sm">
                  {catalog.limits.map((limit) => (
                    <div key={limit.key} className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">{limit.label}</span>
                      <span className="font-semibold tabular-nums">{String(selected.limits?.[limit.key] ?? "-")}</span>
                    </div>
                  ))}
                  <div className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                    <Users className="h-4 w-4" /> {selected.users_count} usuarios en {selected.businesses_count} negocios
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>Cerrar</Button>
            {selected && (
              <Button onClick={() => { const plan = selected; setSelected(null); openEdit(plan); }}>
                Editar plan
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar ${editing.name}` : "Nuevo plan"}</DialogTitle>
            <DialogDescription>
              Configurá funcionalidades y límites. La desactivación es lógica y conserva el historial.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="plan-name">Nombre</Label>
                <Input
                  id="plan-name"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="PRO"
                  disabled={isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-order">Orden</Label>
                <Input
                  id="plan-order"
                  type="number"
                  min={0}
                  value={form.display_order}
                  onChange={(event) => setForm((current) => ({ ...current, display_order: Number(event.target.value) || 0 }))}
                  disabled={isPending}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-description">Descripción</Label>
              <Input
                id="plan-description"
                value={form.description ?? ""}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Plan para comercios en crecimiento"
                disabled={isPending}
              />
            </div>

            <div className="flex flex-wrap gap-6 rounded-lg border border-border p-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(value) => setForm((current) => ({ ...current, is_active: value }))}
                  disabled={isPending || form.is_default}
                />
                Activo
              </label>
              <label className="flex items-center gap-2 text-sm font-medium">
                <Switch
                  checked={form.is_default}
                  onCheckedChange={(value) => setForm((current) => ({ ...current, is_default: value }))}
                  disabled={isPending}
                />
                Plan default
              </label>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold">Funcionalidades</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {catalog.features.map((feature) => (
                  <label key={feature.key} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm" title={feature.description}>
                    <span>{feature.label}</span>
                    <Switch
                      checked={Boolean(form.features[feature.key])}
                      onCheckedChange={(value) => setFeature(feature.key, value)}
                      disabled={isPending}
                    />
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold">Límites</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {catalog.limits.map((limit) => (
                  <div key={limit.key} className="space-y-1">
                    <Label htmlFor={`limit-${limit.key}`} className="text-xs" title={limit.description}>{limit.label}</Label>
                    <Input
                      id={`limit-${limit.key}`}
                      type="number"
                      min={0}
                      value={Number(form.limits[limit.key] ?? 0)}
                      onChange={(event) => setLimit(limit.key, Number(event.target.value) || 0)}
                      disabled={isPending}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={isPending}>
              {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
              {editing ? "Guardar cambios" : "Crear plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
