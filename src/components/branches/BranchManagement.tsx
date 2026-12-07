"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";
import {
  assignSellerBranchAction,
  createBranchAction,
  getBranchAdminDataAction,
  setBranchActiveAction,
} from "@/actions/branches";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const UNASSIGNED_VALUE = "__unassigned__";

interface BranchView {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
}

interface SellerView {
  id: string;
  name: string | null;
  email: string | null;
  branchId: string | null;
  branch: { name: string; isActive: boolean } | null;
}

interface BranchManagementProps {
  initialBranches: BranchView[];
  initialSellers: SellerView[];
}

export function BranchManagement({ initialBranches, initialSellers }: BranchManagementProps) {
  const [branches, setBranches] = useState(initialBranches);
  const [sellers, setSellers] = useState(initialSellers);
  const [branchName, setBranchName] = useState("");
  const [isPending, startTransition] = useTransition();

  const refreshData = async () => {
    const result = await getBranchAdminDataAction();
    if (!result.success || !result.data) return;
    setBranches(result.data.branches.map((branch) => ({
      ...branch,
      createdAt: branch.createdAt.toISOString(),
    })));
    setSellers(result.data.sellers);
  };

  const handleCreateBranch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = branchName.trim();
    if (!name) {
      toast.error("Escribe el nombre de la sucursal.");
      return;
    }

    startTransition(async () => {
      const result = await createBranchAction({ name });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setBranchName("");
      await refreshData();
      toast.success("Sucursal creada.");
    });
  };

  const handleAssignSeller = (userId: string, value: string) => {
    startTransition(async () => {
      const result = await assignSellerBranchAction({
        userId,
        branchId: value === UNASSIGNED_VALUE ? null : value,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      await refreshData();
      toast.success("Asignación de sucursal actualizada.");
    });
  };

  const handleSetBranchActive = (branch: BranchView) => {
    startTransition(async () => {
      const result = await setBranchActiveAction({ branchId: branch.id, isActive: !branch.isActive });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      await refreshData();
      toast.success(branch.isActive ? "Sucursal desactivada." : "Sucursal reactivada.");
    });
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-cyan-700 dark:text-cyan-300">
          <Settings2 aria-hidden="true" className="size-4" />
          <span>Administración del negocio</span>
        </div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Sucursales</h1>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Crea sucursales y asigna cada vendedor a una ubicación. Las ventas y las cajas conservarán su sucursal.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Nueva sucursal</CardTitle>
          <CardDescription>El stock de los productos no se duplica al crearla.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateBranch} className="flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="branch-name">Nombre de la sucursal</label>
            <Input
              id="branch-name"
              value={branchName}
              onChange={(event) => setBranchName(event.target.value)}
              placeholder="Ej. Centro"
              maxLength={80}
              disabled={isPending}
              className="sm:max-w-sm"
            />
            <Button type="submit" disabled={isPending || !branchName.trim()}>
              {isPending ? "Guardando…" : "Crear sucursal"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ubicaciones</CardTitle>
          <CardDescription>{branches.length} sucursales configuradas</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {branches.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-300 p-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
              Todavía no hay sucursales. Crea la primera para empezar a asignar vendedores.
            </p>
          ) : branches.map((branch) => (
            <div key={branch.id} className="flex flex-col justify-between gap-3 rounded-md border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <h2 className="truncate font-medium text-slate-900 dark:text-slate-100">{branch.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {branch.isActive ? "Activa" : "Inactiva"} · Creada {new Date(branch.createdAt).toLocaleDateString("es-AR", { timeZone: "UTC" })}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSetBranchActive(branch)}
                disabled={isPending}
              >
                {branch.isActive ? "Desactivar" : "Reactivar"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vendedores</CardTitle>
          <CardDescription>Un vendedor puede estar asignado a una sola sucursal activa.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sellers.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-300 p-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
              No hay vendedores para asignar.
            </p>
          ) : sellers.map((seller) => (
            <div key={seller.id} className="flex flex-col justify-between gap-3 rounded-md border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900 dark:text-slate-100">{seller.name || seller.email || "Vendedor"}</p>
                {seller.email && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{seller.email}</p>}
                {seller.branch && !seller.branch.isActive && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">La sucursal asignada está inactiva.</p>
                )}
              </div>
              <div className="w-full sm:w-56">
                <label className="sr-only" htmlFor={`seller-branch-${seller.id}`}>Sucursal de {seller.name || seller.email || "vendedor"}</label>
                <Select
                  value={seller.branchId ?? UNASSIGNED_VALUE}
                  onValueChange={(value) => handleAssignSeller(seller.id, value)}
                  disabled={isPending}
                >
                  <SelectTrigger id={`seller-branch-${seller.id}`}>
                    <SelectValue placeholder="Sin sucursal" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNASSIGNED_VALUE}>Sin sucursal</SelectItem>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id} disabled={!branch.isActive}>
                        {branch.name}{branch.isActive ? "" : " (inactiva)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
