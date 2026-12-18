"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Edit2,
  ShieldCheck,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Settings2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createBusinessAction,
  createBusinessAdminAction,
  deactivateBusinessAdminAction,
  getBusinessAdminsAction,
  getAllBusinesses,
  saveCustomPlanAction,
  updateBusinessAction,
  updateBusinessPlanAction,
  type BusinessAdminUser,
} from "@/actions/superadmin";
import { updateBusinessStatusAction } from "@/actions/business";
import type { FeatureCatalog, PlanRecord } from "@/types/plans";

type BusinessRecord = {
  id: string;
  name: string;
  slug: string;
  timezone: string | null;
  account_status: string;
  plan_name: string | null;
  owner_name: string | null;
  owner_email: string | null;
  users_count: number;
  billed_total: string;
  arca_configured: boolean;
  created_at: string;
  updated_at: string;
  feature_overrides?: Record<string, unknown>;
  limit_overrides?: Record<string, unknown>;
};

const emptyBusiness = {
  name: "",
  slug: "",
  timezone: "America/Argentina/Buenos_Aires",
  admin_name: "",
  admin_email: "",
  admin_password: "",
};

const emptyEdit = { name: "", slug: "", timezone: "" };

const adminStatusLabel = (status: string) =>
  status === "ACTIVE" ? "Activo" : status === "DISABLED" ? "Inactivo" : status;

const adminStatusClass = (status: string) =>
  status === "ACTIVE"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
    : "border-muted-foreground/30 bg-muted text-muted-foreground";

const businessStatusStripeClass = (status: string) =>
  status === "ACTIVO"
    ? "bg-emerald-500"
    : status === "MOROSO"
      ? "bg-amber-500"
      : "bg-rose-500";

const actionIconButtonClass =
  "group bg-transparent text-muted-foreground shadow-none hover:bg-transparent hover:text-muted-foreground dark:text-white dark:hover:text-white";

const actionIconClass = {
  sky: "h-4 w-4 text-muted-foreground transition-colors group-hover:text-sky-600 dark:text-white dark:group-hover:text-sky-400",
  amber: "h-4 w-4 text-muted-foreground transition-colors group-hover:text-amber-600 dark:text-white dark:group-hover:text-amber-400",
  violet: "h-4 w-4 text-muted-foreground transition-colors group-hover:text-violet-600 dark:text-white dark:group-hover:text-violet-400",
  cyan: "h-4 w-4 text-muted-foreground transition-colors group-hover:text-cyan-600 dark:text-white dark:group-hover:text-cyan-400",
  rose: "h-4 w-4 text-muted-foreground transition-colors group-hover:text-rose-600 dark:text-white dark:group-hover:text-rose-400",
  emerald: "h-4 w-4 text-muted-foreground transition-colors group-hover:text-emerald-600 dark:text-white dark:group-hover:text-emerald-400",
};

export function BusinessManager({
  initialBusinesses,
  plans,
  catalog,
  initialOpenBusinessId = null,
}: {
  initialBusinesses: BusinessRecord[];
  plans: PlanRecord[];
  catalog: FeatureCatalog;
  initialOpenBusinessId?: string | null;
}) {
  const router = useRouter();
  const restoredModalRef = useRef(false);
  const initialOpenBusiness =
    initialBusinesses.find((business) => business.id === initialOpenBusinessId) ?? null;
  const [businesses, setBusinesses] = useState(initialBusinesses);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyBusiness);
  const [editBusiness, setEditBusiness] = useState<BusinessRecord | null>(null);
  const [editForm, setEditForm] = useState(emptyEdit);
  const [planBusiness, setPlanBusiness] = useState<BusinessRecord | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [planMode, setPlanMode] = useState<"preset" | "custom">("preset");
  const [adminsBusiness, setAdminsBusiness] = useState<BusinessRecord | null>(initialOpenBusiness);
  const [admins, setAdmins] = useState<BusinessAdminUser[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(Boolean(initialOpenBusiness));
  const [adminForm, setAdminForm] = useState({ name: "", email: "", password: "" });
  const [customFeatures, setCustomFeatures] = useState<Record<string, boolean>>({});
  const [customLimits, setCustomLimits] = useState<Record<string, number>>({});
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    action: () => void;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return businesses.filter((business) => {
      const matchesTerm =
        !term ||
        `${business.name} ${business.slug} ${business.owner_email ?? ""}`.toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "ALL" || business.account_status === statusFilter;
      return matchesTerm && matchesStatus;
    });
  }, [businesses, search, statusFilter]);

  const reload = async () => {
    const result = await getAllBusinesses();
    if ("success" in result && Array.isArray(result.success)) {
      setBusinesses(result.success as unknown as BusinessRecord[]);
    }
  };

  const openCreate = () => {
    setCreateForm(emptyBusiness);
    setCreateOpen(true);
  };

  const submitCreate = () => {
    const duplicate = businesses.some(
      (business) =>
        business.owner_email?.toLowerCase() === createForm.admin_email.trim().toLowerCase(),
    );
    if (duplicate) {
      toast.error("Ya existe un negocio con ese administrador");
      return;
    }

    startTransition(async () => {
      const result = await createBusinessAction(createForm);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Negocio y administrador creados");
      setCreateOpen(false);
      await reload();
      router.refresh();
    });
  };

  const openEdit = (business: BusinessRecord) => {
    setEditBusiness(business);
    setEditForm({
      name: business.name,
      slug: business.slug,
      timezone: business.timezone ?? "",
    });
  };

  const submitEdit = () => {
    if (!editBusiness) return;
    startTransition(async () => {
      const result = await updateBusinessAction(editBusiness.id, editForm);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Negocio actualizado");
      setEditBusiness(null);
      await reload();
      router.refresh();
    });
  };

  const loadCustomValues = (business: BusinessRecord) => {
    const currentPlan = plans.find((plan) => plan.name === business.plan_name);
    const planFeatures = (currentPlan?.features ?? {}) as Record<string, unknown>;
    const planLimits = (currentPlan?.limits ?? {}) as Record<string, unknown>;
    const featureOverrides = business.feature_overrides ?? {};
    const limitOverrides = business.limit_overrides ?? {};
    setCustomFeatures(Object.fromEntries(catalog.features.map((feature) => [
      feature.key,
      typeof featureOverrides[feature.key] === "boolean"
        ? featureOverrides[feature.key]
        : Boolean(planFeatures[feature.key] ?? feature.default),
    ])) as Record<string, boolean>);
    setCustomLimits(Object.fromEntries(catalog.limits.map((limit) => [
      limit.key,
      typeof limitOverrides[limit.key] === "number"
        ? limitOverrides[limit.key]
        : Number(planLimits[limit.key] ?? limit.default) || 0,
    ])) as Record<string, number>);
  };

  const openAdmins = async (business: BusinessRecord) => {
    setAdminsBusiness(business);
    setAdmins([]);
    setAdminForm({ name: "", email: "", password: "" });
    setAdminsLoading(true);
    const result = await getBusinessAdminsAction(business.id);
    if (result.success) setAdmins(result.data as BusinessAdminUser[]);
    else toast.error("No se pudieron cargar los administradores");
    setAdminsLoading(false);
  };

  const closeAdmins = () => {
    setAdminsBusiness(null);
    if (initialOpenBusinessId) {
      router.replace("/superadmin/businesses");
    }
  };

  useEffect(() => {
    if (!initialOpenBusiness || restoredModalRef.current) return;
    restoredModalRef.current = true;
    let active = true;
    void (async () => {
      const result = await getBusinessAdminsAction(initialOpenBusiness.id);
      if (!active) return;
      if (result.success) setAdmins(result.data as BusinessAdminUser[]);
      else toast.error("No se pudieron cargar los administradores");
      setAdminsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [initialOpenBusiness]);

  const submitAdmin = () => {
    if (!adminsBusiness) return;
    startTransition(async () => {
      const result = await createBusinessAdminAction(adminsBusiness.id, adminForm);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Administrador creado");
      setAdminForm({ name: "", email: "", password: "" });
      const refreshed = await getBusinessAdminsAction(adminsBusiness.id);
      if (refreshed.success) setAdmins(refreshed.data as BusinessAdminUser[]);
      await reload();
      router.refresh();
    });
  };

  const performDeactivateAdmin = (
    business: BusinessRecord,
    admin: BusinessAdminUser,
  ) => {
    startTransition(async () => {
      const result = await deactivateBusinessAdminAction(business.id, admin.id);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      const businessDeactivated = "businessDeactivated" in result && result.businessDeactivated;
      toast.success(businessDeactivated ? "Administrador y negocio dados de baja" : "Administrador dado de baja");
      setConfirmState(null);
      if (businessDeactivated) {
        closeAdmins();
      } else {
        const refreshed = await getBusinessAdminsAction(business.id);
        if (refreshed.success) setAdmins(refreshed.data as BusinessAdminUser[]);
      }
      await reload();
      router.refresh();
    });
  };

  const deactivateAdmin = (admin: BusinessAdminUser) => {
    if (!adminsBusiness) return;
    const business = adminsBusiness;
    const activeAdmins = admins.filter((item) => item.status === "ACTIVE").length;
    const lastAdmin = activeAdmins <= 1;
    setConfirmState({
      title: lastAdmin ? "Dar de baja el último administrador" : "Dar de baja administrador",
      description: lastAdmin
        ? `Si das de baja a ${admin.name || admin.email}, también se dará de baja el negocio "${business.name}".`
        : `¿Dar de baja a ${admin.name || admin.email}?`,
      confirmLabel: "Dar de baja",
      destructive: true,
      action: () => performDeactivateAdmin(business, admin),
    });
  };

  const openPlan = (business: BusinessRecord) => {
    setAdminsBusiness(null);
    setPlanBusiness(business);
    const current = plans.find((plan) => plan.name === business.plan_name);
    const isCustom = Boolean(business.plan_name?.toLowerCase().startsWith("custom_"));
    setPlanMode(isCustom ? "custom" : "preset");
    setSelectedPlanId(current?.id ?? plans.find((plan) => plan.is_active && !plan.is_custom)?.id ?? "");
    if (isCustom) loadCustomValues(business);
  };

  const submitPlan = () => {
    if (!planBusiness) return;
    if (planMode === "preset" && !selectedPlanId) return;

    startTransition(async () => {
      const result = planMode === "custom"
        ? await saveCustomPlanAction(planBusiness.id, {
            features: customFeatures,
            limits: customLimits,
          })
        : await updateBusinessPlanAction({
            businessId: planBusiness.id,
            planDefinitionId: selectedPlanId,
            featureOverrides: {},
            limitOverrides: {},
          });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(planMode === "custom" ? "Plan personalizado guardado" : "Plan asignado");
      setPlanBusiness(null);
      await reload();
      router.refresh();
    });
  };

  const performToggleStatus = (
    business: BusinessRecord,
    next: "ACTIVO" | "DESACTIVADO",
  ) => {
    startTransition(async () => {
      const result = await updateBusinessStatusAction(business.id, next);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(next === "ACTIVO" ? "Negocio activado" : "Negocio dado de baja");
      setConfirmState(null);
      closeAdmins();
      await reload();
      router.refresh();
    });
  };

  const toggleStatus = (business: BusinessRecord) => {
    const next = business.account_status === "DESACTIVADO" ? "ACTIVO" : "DESACTIVADO";
    if (next === "DESACTIVADO") {
      setConfirmState({
        title: "Dar de baja el negocio",
        description: `¿Dar de baja el negocio ${business.name}? No se borrarán los datos.`,
        confirmLabel: "Dar de baja",
        destructive: true,
        action: () => performToggleStatus(business, next),
      });
      return;
    }
    performToggleStatus(business, next);
  };

  return (
    <div className="space-y-6">
      <SuperadminPageHeader
        title="Negocios"
        description="Alta con administrador, planes, estado, ARCA y facturación agregada."
      />

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por negocio, slug o admin..."
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[190px]" aria-label="Filtrar negocios por estado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los estados</SelectItem>
                <SelectItem value="ACTIVO">Activos</SelectItem>
                <SelectItem value="MOROSO">Morosos</SelectItem>
                <SelectItem value="DESACTIVADO">Dados de baja</SelectItem>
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
                <TableHead>Negocio</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Usuarios</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>ARCA</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No hay negocios que coincidan con el filtro.
                  </TableCell>
                </TableRow>
              ) : visible.map((business) => (
                <TableRow
                  key={business.id}
                  className="cursor-pointer hover:bg-muted/40"
                  title={`Estado: ${business.account_status}`}
                  onClick={() => void openAdmins(business)}
                >
                  <TableCell className="relative pl-5">
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute bottom-1 left-1.5 top-1 w-1.5 rounded-full ${businessStatusStripeClass(business.account_status)}`}
                    />
                    <div className="font-semibold">{business.name}</div>
                    <div className="text-xs text-muted-foreground">{business.slug}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{business.owner_name || "Sin nombre"}</div>
                    <div className="text-xs text-muted-foreground">{business.owner_email || "Sin email"}</div>
                  </TableCell>
                  <TableCell className="tabular-nums">{business.users_count}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300">
                      {business.plan_name || "Fallback"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        business.arca_configured
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                          : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                      }
                    >
                      {business.arca_configured ? "Configurado" : "Pendiente"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
                      <Button variant="ghost" size="icon" className={actionIconButtonClass} title="Ver administradores" aria-label="Ver administradores" onClick={() => void openAdmins(business)} disabled={isPending || adminsLoading}>
                        <Users className={actionIconClass.sky} />
                      </Button>
                      <Button variant="ghost" size="icon" className={actionIconButtonClass} title="Editar negocio" aria-label="Editar negocio" onClick={() => openEdit(business)} disabled={isPending}>
                        <Edit2 className={actionIconClass.amber} />
                      </Button>
                      <Button variant="ghost" size="icon" className={actionIconButtonClass} title="Asignar plan" aria-label="Asignar plan" onClick={() => openPlan(business)} disabled={isPending}>
                        <Settings2 className={actionIconClass.violet} />
                      </Button>
                      <Button asChild variant="ghost" size="icon" className={actionIconButtonClass} title="Configurar ARCA">
                        <Link href={`/superadmin/businesses/${business.id}/arca`} aria-label="Configurar ARCA">
                          <ShieldCheck className={actionIconClass.cyan} />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={actionIconButtonClass}
                        title={business.account_status === "DESACTIVADO" ? "Reactivar" : "Dar de baja"}
                        aria-label={business.account_status === "DESACTIVADO" ? "Reactivar" : "Dar de baja"}
                        onClick={() => toggleStatus(business)}
                        disabled={isPending}
                      >
                        <Power
                          className={
                            business.account_status === "DESACTIVADO"
                              ? actionIconClass.emerald
                              : actionIconClass.rose
                          }
                        />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!adminsBusiness} onOpenChange={(open) => !open && closeAdmins()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{adminsBusiness?.name || "Detalle del negocio"}</DialogTitle>
            <DialogDescription>{adminsBusiness?.slug}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-sm dark:border-blue-900/60 dark:bg-blue-950/30">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">Plan</p>
              <p className="mt-1 font-semibold text-blue-800 dark:text-blue-200">
                {adminsBusiness?.plan_name || "Fallback"}
              </p>
            </div>
            <div
              className={
                adminsBusiness?.account_status === "ACTIVO"
                  ? "rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/30"
                  : "rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-sm dark:border-rose-900/60 dark:bg-rose-950/30"
              }
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</p>
              <Badge
                variant="outline"
                className={
                  adminsBusiness?.account_status === "ACTIVO"
                    ? "mt-1 border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                    : "mt-1 border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                }
              >
                {adminsBusiness?.account_status}
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Administradores</h3>
              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                {admins.filter((admin) => admin.status === "ACTIVE").length} activos
              </Badge>
            </div>
            {adminsLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Cargando administradores...</p>
            ) : admins.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Este negocio no tiene administradores.</p>
            ) : admins.map((admin) => (
              <div key={admin.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{admin.name || "Sin nombre"}</p>
                  <p className="truncate text-xs text-muted-foreground">{admin.email || "Sin email"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={adminStatusClass(admin.status)}>
                    {adminStatusLabel(admin.status)}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={actionIconButtonClass}
                    title={admins.filter((item) => item.status === "ACTIVE").length <= 1 ? "Último administrador: también se dará de baja el negocio" : "Dar de baja administrador"}
                    onClick={() => deactivateAdmin(admin)}
                    disabled={isPending || admin.status !== "ACTIVE"}
                  >
                    <Power className={actionIconClass.rose} />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
            <h3 className="text-sm font-bold">Agregar administrador</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Nombre" value={adminForm.name} onChange={(event) => setAdminForm({ ...adminForm, name: event.target.value })} disabled={isPending} />
              <Input type="email" placeholder="Email" value={adminForm.email} onChange={(event) => setAdminForm({ ...adminForm, email: event.target.value })} disabled={isPending} />
              <Input type="password" placeholder="Contraseña" value={adminForm.password} onChange={(event) => setAdminForm({ ...adminForm, password: event.target.value })} disabled={isPending} />
              <Button onClick={submitAdmin} disabled={isPending}>Agregar</Button>
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                onClick={() => adminsBusiness && openPlan(adminsBusiness)}
                disabled={isPending}
              >
                <Pencil className="mr-2 h-4 w-4" /> Plan
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 hover:text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300"
              >
                <Link href={`/superadmin/businesses/${adminsBusiness?.id}/arca?from=admins`}>
                  <ShieldCheck className="mr-2 h-4 w-4" /> ARCA
                </Link>
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="min-w-24" onClick={closeAdmins}>Cerrar</Button>
              <Button
                variant={adminsBusiness?.account_status === "DESACTIVADO" ? "default" : "destructive"}
                className="min-w-24"
                onClick={() => adminsBusiness && toggleStatus(adminsBusiness)}
                disabled={isPending}
              >
                {adminsBusiness?.account_status === "DESACTIVADO" ? "Activar" : "Baja"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Nuevo negocio</DialogTitle>
            <DialogDescription>Crea la cuenta y su administrador inicial. Se asigna el plan DEMO por defecto.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Nombre del negocio</Label>
                <Input value={createForm.name} onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })} placeholder="Ej. Stockia Centro" disabled={isPending} />
              </div>
              <div className="space-y-2">
                <Label>Slug</Label>
                <Input value={createForm.slug} onChange={(event) => setCreateForm({ ...createForm, slug: event.target.value })} placeholder="mi-negocio" disabled={isPending} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Zona horaria</Label>
              <Input value={createForm.timezone} onChange={(event) => setCreateForm({ ...createForm, timezone: event.target.value })} placeholder="America/Argentina/Buenos_Aires" disabled={isPending} />
            </div>
            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Nombre del administrador</Label>
                <Input value={createForm.admin_name} onChange={(event) => setCreateForm({ ...createForm, admin_name: event.target.value })} placeholder="Nombre y apellido" disabled={isPending} />
              </div>
              <div className="space-y-2">
                <Label>Email del administrador</Label>
                <Input type="email" value={createForm.admin_email} onChange={(event) => setCreateForm({ ...createForm, admin_email: event.target.value })} placeholder="admin@negocio.com" disabled={isPending} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Contraseña inicial</Label>
                <Input type="password" value={createForm.admin_password} onChange={(event) => setCreateForm({ ...createForm, admin_password: event.target.value })} placeholder="Mínimo 8 caracteres" disabled={isPending} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={isPending}>Cancelar</Button>
            <Button onClick={submitCreate} disabled={isPending}>{isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Crear negocio</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editBusiness} onOpenChange={(open) => !open && setEditBusiness(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar negocio</DialogTitle>
            <DialogDescription>Datos de cuenta y slug.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Nombre</Label><Input value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} disabled={isPending} /></div>
            <div className="space-y-2"><Label>Slug</Label><Input value={editForm.slug} onChange={(event) => setEditForm({ ...editForm, slug: event.target.value })} disabled={isPending} /></div>
            <div className="space-y-2"><Label>Zona horaria</Label><Input value={editForm.timezone} onChange={(event) => setEditForm({ ...editForm, timezone: event.target.value })} disabled={isPending} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditBusiness(null)} disabled={isPending}>Cancelar</Button>
            <Button onClick={submitEdit} disabled={isPending}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!planBusiness} onOpenChange={(open) => !open && setPlanBusiness(null)}>
        <DialogContent className="flex h-[min(90vh,720px)] max-h-[90vh] flex-col overflow-hidden sm:max-w-2xl">
          <DialogHeader className="shrink-0">
            <DialogTitle>Plan del negocio</DialogTitle>
            <DialogDescription>{planBusiness?.name}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            <Tabs
              value={planMode}
              className="flex h-full flex-col"
              onValueChange={(value) => {
                const next = value as "preset" | "custom";
                setPlanMode(next);
                if (next === "custom" && planBusiness) loadCustomValues(planBusiness);
              }}
            >
              <TabsList className="grid w-full shrink-0 grid-cols-2">
                <TabsTrigger value="preset" disabled={isPending}>Plan existente</TabsTrigger>
                <TabsTrigger value="custom" disabled={isPending}>Personalizado</TabsTrigger>
              </TabsList>
              <TabsContent value="preset" className="mt-4 min-h-[420px] space-y-2">
                <Label>Plan</Label>
                <Select
                  value={selectedPlanId || undefined}
                  onValueChange={setSelectedPlanId}
                  disabled={isPending}
                >
                  <SelectTrigger className="w-full" aria-label="Seleccionar plan">
                    <SelectValue placeholder="Seleccioná un plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans
                      .filter((plan) => plan.is_active && !plan.is_custom)
                      .map((plan) => (
                        <SelectItem key={plan.id} value={plan.id}>{plan.name}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </TabsContent>
              <TabsContent value="custom" className="mt-4 min-h-[420px] space-y-5">
                <div>
                  <h3 className="mb-3 text-sm font-bold">Funcionalidades</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {catalog.features.map((feature) => (
                      <label key={feature.key} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                        <span>{feature.label}</span>
                        <Switch
                          checked={Boolean(customFeatures[feature.key])}
                          onCheckedChange={(value) => setCustomFeatures((current) => ({ ...current, [feature.key]: value }))}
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
                        <Label className="text-xs">{limit.label}</Label>
                        <Input
                          type="number"
                          min={0}
                          value={Number(customLimits[limit.key] ?? 0)}
                          onChange={(event) => setCustomLimits((current) => ({ ...current, [limit.key]: Math.max(0, Number(event.target.value) || 0) }))}
                          disabled={isPending}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
          <DialogFooter className="shrink-0">
            <Button variant="outline" onClick={() => setPlanBusiness(null)} disabled={isPending}>Cancelar</Button>
            <Button onClick={submitPlan} disabled={isPending || (planMode === "preset" && !selectedPlanId)}>
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmState}
        onOpenChange={(open) => !open && setConfirmState(null)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        pending={isPending}
        onConfirm={() => confirmState?.action()}
      />
    </div>
  );
}
