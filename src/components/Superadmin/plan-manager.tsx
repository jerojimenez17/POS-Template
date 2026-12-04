"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  Edit2,
  Loader2,
  Power,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  getPlansAction,
  updatePlanAction,
  type PlanInput,
  type PlanRecord,
} from "@/actions/plans";

type FeatureKey = keyof PlanInput["features"];
type LimitKey = keyof PlanInput["limits"];

const FEATURE_LABELS: Array<{ key: FeatureKey; label: string }> = [
  { key: "hasAfipBilling", label: "Facturación ARCA" },
  { key: "hasPublicCatalog", label: "Catálogo público" },
  { key: "hasClientLedger", label: "Cuenta corriente" },
  { key: "hasMultiCashbox", label: "Múltiples cajas" },
  { key: "hasSupplierFilter", label: "Filtro por proveedor" },
  { key: "hasBudget", label: "Presupuestos" },
  { key: "hasNegativeStock", label: "Stock negativo" },
];

const LIMIT_LABELS: Array<{ key: LimitKey; label: string }> = [
  { key: "maxUsers", label: "Usuarios" },
  { key: "maxProducts", label: "Productos" },
  { key: "maxCashboxes", label: "Cajas" },
  { key: "maxClients", label: "Clientes" },
  { key: "dailySalesLimit", label: "Ventas diarias" },
  { key: "dailyProductsLimit", label: "Productos diarios" },
  { key: "dailyClientsLimit", label: "Clientes diarios" },
];

const emptyPlan = (): PlanInput => ({
  name: "",
  description: "",
  features: {
    hasAfipBilling: false,
    hasPublicCatalog: false,
    hasClientLedger: false,
    hasMultiCashbox: false,
    hasSupplierFilter: false,
    hasBudget: false,
    hasNegativeStock: false,
  },
  limits: {
    maxUsers: 1,
    maxProducts: 100,
    maxCashboxes: 1,
    maxClients: 50,
    dailySalesLimit: 999999,
    dailyProductsLimit: 999999,
    dailyClientsLimit: 999999,
  },
  is_active: true,
  is_default: false,
  display_order: 0,
});

function planFromRecord(plan: PlanRecord): PlanInput {
  const features = (plan.features ?? {}) as Record<string, unknown>;
  const limits = (plan.limits ?? {}) as Record<string, unknown>;
  const bool = (key: FeatureKey) => (typeof features[key] === "boolean" ? features[key] as boolean : false);
  const number = (key: LimitKey) => (typeof limits[key] === "number" ? limits[key] as number : 0);

  return {
    name: plan.name,
    description: plan.description ?? "",
    features: Object.fromEntries(FEATURE_LABELS.map(({ key }) => [key, bool(key)])) as PlanInput["features"],
    limits: Object.fromEntries(LIMIT_LABELS.map(({ key }) => [key, number(key)])) as PlanInput["limits"],
    is_active: plan.is_active,
    is_default: plan.is_default,
    display_order: plan.display_order,
  };
}

const featureCount = (plan: PlanRecord) =>
  FEATURE_LABELS.filter(({ key }) => Boolean(plan.features?.[key])).length;

export function PlanManager({ initialPlans }: { initialPlans: PlanRecord[] }) {
  const router = useRouter();
  const [plans, setPlans] = useState(initialPlans);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PlanRecord | null>(null);
  const [form, setForm] = useState<PlanInput>(emptyPlan);
  const [isPending, startTransition] = useTransition();

  const reload = async () => {
    const result = await getPlansAction();
    if (result.success) setPlans(result.data);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyPlan());
    setDialogOpen(true);
  };

  const openEdit = (plan: PlanRecord) => {
    setEditing(plan);
    setForm(planFromRecord(plan));
    setDialogOpen(true);
  };

  const save = () => {
    startTransition(async () => {
      const result = editing
        ? await updatePlanAction(editing.id, form)
        : await createPlanAction(form);

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(editing ? "Plan actualizado" : "Plan creado");
      setDialogOpen(false);
      await reload();
      router.refresh();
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
      await reload();
      router.refresh();
    });
  };

  const setFeature = (key: FeatureKey, value: boolean) => {
    setForm((current) => ({
      ...current,
      features: { ...current.features, [key]: value },
    }));
  };

  const setLimit = (key: LimitKey, value: number) => {
    setForm((current) => ({
      ...current,
      limits: { ...current.limits, [key]: Math.max(0, value) },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">SaaS</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Planes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alta, modificación y desactivación de planes. Nunca se elimina un plan físicamente.
          </p>
        </div>
        <Button onClick={openCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" /> Nuevo plan
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Planes configurados</CardTitle>
          <CardDescription>
            Los planes activos pueden asignarse a cuentas. Los inactivos quedan como historial.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Funciones</TableHead>
                <TableHead>Límites</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Orden</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No hay planes configurados.
                  </TableCell>
                </TableRow>
              ) : plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell>
                    <div className="font-semibold">{plan.name}</div>
                    <div className="max-w-[260px] truncate text-xs text-muted-foreground">
                      {plan.description || "Sin descripción"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{featureCount(plan)} de {FEATURE_LABELS.length} activas</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-muted-foreground">
                      {LIMIT_LABELS.slice(0, 4).map(({ key, label }) => `${label}: ${plan.limits?.[key] ?? "-"}`).join(" · ")}
                    </span>
                  </TableCell>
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
                  <TableCell className="tabular-nums">{plan.display_order}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(plan)} disabled={isPending} title="Editar plan">
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deactivate(plan)}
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
                {FEATURE_LABELS.map(({ key, label }) => (
                  <label key={key} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                    <span>{label}</span>
                    <Switch
                      checked={form.features[key]}
                      onCheckedChange={(value) => setFeature(key, value)}
                      disabled={isPending}
                    />
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold">Límites</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {LIMIT_LABELS.map(({ key, label }) => (
                  <div key={key} className="space-y-1">
                    <Label htmlFor={`limit-${key}`} className="text-xs">{label}</Label>
                    <Input
                      id={`limit-${key}`}
                      type="number"
                      min={0}
                      value={form.limits[key]}
                      onChange={(event) => setLimit(key, Number(event.target.value) || 0)}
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
