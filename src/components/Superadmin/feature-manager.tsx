"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Edit2, Loader2, Plus, Power, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SuperadminPageHeader } from "@/components/Superadmin/superadmin-page-header";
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
  createFeatureAction,
  deactivateFeatureAction,
  getFeaturesAction,
  updateFeatureAction,
} from "@/actions/features";
import type {
  CreateFeatureInput,
  UpdateFeatureInput,
} from "@/schemas/plan-actions";
import type { FeatureDefinition } from "@/types/plans";

type FeatureForm = {
  key: string;
  label: string;
  description: string;
  kind: "boolean" | "limit";
  group: string;
  default: boolean | number;
  is_active: boolean;
  display_order: number;
};

const emptyForm = (): FeatureForm => ({
  key: "",
  label: "",
  description: "",
  kind: "boolean",
  group: "General",
  default: false,
  is_active: true,
  display_order: 0,
});

const featureFromRecord = (feature: FeatureDefinition): FeatureForm => ({
  key: feature.key,
  label: feature.label,
  description: feature.description,
  kind: feature.kind,
  group: feature.group,
  default: typeof feature.default === "number" ? feature.default : Boolean(feature.default),
  is_active: feature.is_active,
  display_order: feature.display_order,
});

export function FeatureManager({ initialFeatures }: { initialFeatures: FeatureDefinition[] }) {
  const [features, setFeatures] = useState(initialFeatures);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FeatureDefinition | null>(null);
  const [form, setForm] = useState<FeatureForm>(emptyForm);
  const [featureToDeactivate, setFeatureToDeactivate] = useState<FeatureDefinition | null>(null);
  const [isPending, startTransition] = useTransition();

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return features.filter((feature) => {
      const matchesTerm =
        !term ||
        `${feature.key} ${feature.label} ${feature.group}`.toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" ? feature.is_active : !feature.is_active);
      return matchesTerm && matchesStatus;
    });
  }, [features, search, statusFilter]);

  const reload = async () => {
    const result = await getFeaturesAction(true);
    if (result.success) setFeatures([...result.data.features, ...result.data.limits]);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setDialogOpen(true);
  };

  const openEdit = (feature: FeatureDefinition) => {
    setEditing(feature);
    setForm(featureFromRecord(feature));
    setDialogOpen(true);
  };

  const save = () => {
    if (form.kind === "boolean" && typeof form.default !== "boolean") {
      toast.error("El default debe ser booleano");
      return;
    }
    if (form.kind === "limit" && typeof form.default !== "number") {
      toast.error("El default debe ser numérico");
      return;
    }

    startTransition(async () => {
      const payload = {
        label: form.label,
        description: form.description,
        kind: form.kind,
        group: form.group,
        default: form.default,
        is_active: form.is_active,
        display_order: form.display_order,
      };

      const result = editing
        ? await updateFeatureAction(editing.id, payload as UpdateFeatureInput)
        : await createFeatureAction({ ...payload, key: form.key } as CreateFeatureInput);

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(editing ? "Feature actualizada" : "Feature creada");
      setDialogOpen(false);
      await reload();
    });
  };

  const confirmDeactivate = () => {
    const feature = featureToDeactivate;
    if (!feature) return;
    startTransition(async () => {
      const result = await deactivateFeatureAction(feature.id);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Feature desactivada");
      setFeatureToDeactivate(null);
      await reload();
    });
  };

  return (
    <div className="space-y-6">
      <SuperadminPageHeader
        title="Features"
        description="Catálogo de funcionalidades y límites que se usan al configurar planes."
      />

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por key, label o grupo..." className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]" aria-label="Filtrar features por estado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los estados</SelectItem>
                <SelectItem value="ACTIVE">Activas</SelectItem>
                <SelectItem value="INACTIVE">Inactivas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={openCreate} disabled={isPending}>
            <Plus className="mr-2 h-4 w-4" /> Nuevo
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Feature</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Grupo</TableHead>
                <TableHead>Default</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No hay features que coincidan.</TableCell></TableRow>
              ) : visible.map((feature) => (
                <TableRow key={feature.id}>
                  <TableCell>
                    <div className="font-semibold">{feature.label}</div>
                    <div className="max-w-[260px] truncate text-xs text-muted-foreground">{feature.description}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{feature.key}</TableCell>
                  <TableCell><Badge variant="outline">{feature.kind}</Badge></TableCell>
                  <TableCell>{feature.group}</TableCell>
                  <TableCell className="font-mono text-xs">{String(feature.default)}</TableCell>
                  <TableCell>
                    <Badge variant={feature.is_active ? "default" : "secondary"}>
                      {feature.is_active ? "Activa" : "Inactiva"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(feature)} disabled={isPending} title="Editar feature">
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setFeatureToDeactivate(feature)} disabled={isPending || !feature.is_active} title="Desactivar feature">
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
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar ${editing.label}` : "Nueva feature"}</DialogTitle>
            <DialogDescription>La key no se puede cambiar después de crear la feature.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Key</Label>
                <Input value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value })} disabled={isPending || Boolean(editing)} placeholder="hasProductImages" />
              </div>
              <div className="space-y-2">
                <Label>Label</Label>
                <Input value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} disabled={isPending} placeholder="Imágenes de productos" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descripción</Label>
              <Input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} disabled={isPending} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Grupo</Label>
                <Input value={form.group} onChange={(event) => setForm({ ...form, group: event.target.value })} disabled={isPending} />
              </div>
              <div className="space-y-2">
                <Label>Tipo</Label>
                <select
                  value={form.kind}
                  onChange={(event) => {
                    const kind = event.target.value as "boolean" | "limit";
                    setForm({ ...form, kind, default: kind === "boolean" ? false : 0 });
                  }}
                  disabled={isPending}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="boolean">Booleana</option>
                  <option value="limit">Límite</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Orden</Label>
                <Input type="number" min={0} value={form.display_order} onChange={(event) => setForm({ ...form, display_order: Number(event.target.value) || 0 })} disabled={isPending} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Default</Label>
                {form.kind === "boolean" ? (
                  <div className="flex h-10 items-center gap-2 rounded-md border border-input px-3">
                    <Switch checked={Boolean(form.default)} onCheckedChange={(value) => setForm({ ...form, default: value })} disabled={isPending} />
                    <span className="text-sm">{form.default ? "Activo" : "Inactivo"}</span>
                  </div>
                ) : (
                  <Input type="number" min={0} value={Number(form.default)} onChange={(event) => setForm({ ...form, default: Number(event.target.value) || 0 })} disabled={isPending} />
                )}
              </div>
              <div className="space-y-2">
                <Label>Estado</Label>
                <div className="flex h-10 items-center gap-2 rounded-md border border-input px-3">
                  <Switch checked={form.is_active} onCheckedChange={(value) => setForm({ ...form, is_active: value })} disabled={isPending} />
                  <span className="text-sm">{form.is_active ? "Activa" : "Inactiva"}</span>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isPending}>Cancelar</Button>
            <Button onClick={save} disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!featureToDeactivate}
        onOpenChange={(open) => !open && setFeatureToDeactivate(null)}
        title="Desactivar feature"
        description={
          featureToDeactivate
            ? `¿Desactivar la feature ${featureToDeactivate.label}? No se eliminará.`
            : ""
        }
        confirmLabel="Desactivar"
        destructive
        pending={isPending}
        onConfirm={confirmDeactivate}
      />
    </div>
  );
}
