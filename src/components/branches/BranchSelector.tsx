"use client";

import { MapPin } from "lucide-react";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBranchContext } from "@/context/BranchContext";
import { ALL_BRANCHES_VALUE } from "@/types/branch-context";

export function BranchSelector() {
  const {
    featureEnabled,
    scope,
    selectedBranchId,
    selectedBranchName,
    branches,
    canSelect,
    isLoading,
    isChanging,
    setActiveBranch,
  } = useBranchContext();

  if (!featureEnabled || isLoading) return null;

  if (!canSelect) {
    if (scope === "unassigned") {
      return (
        <div className="flex h-9 items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 text-sm text-amber-700 dark:text-amber-300" role="status">
          <MapPin aria-hidden="true" className="size-4 shrink-0" />
          <span>Sin sucursal asignada</span>
        </div>
      );
    }

    return (
      <div className="flex h-9 max-w-48 items-center gap-2 rounded-md border border-slate-300/70 bg-white/70 px-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200" aria-label={`Sucursal asignada: ${selectedBranchName ?? "sin asignar"}`}>
        <MapPin aria-hidden="true" className="size-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
        <span className="truncate">{selectedBranchName ?? "Sin sucursal"}</span>
      </div>
    );
  }

  const value = scope === "all" ? ALL_BRANCHES_VALUE : selectedBranchId ?? ALL_BRANCHES_VALUE;

  const handleChange = async (nextValue: string) => {
    const result = await setActiveBranch(nextValue);
    if (!result.success) toast.error(result.error ?? "No se pudo cambiar la sucursal activa.");
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      <label className="hidden shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 sm:inline" htmlFor="active-branch-select">
        Sucursal
      </label>
      <Select value={value} onValueChange={handleChange} disabled={isChanging}>
        <SelectTrigger
          id="active-branch-select"
          aria-label="Sucursal activa"
          aria-busy={isChanging}
          className="h-9 min-w-36 max-w-48 border-slate-300/70 bg-white/70 text-slate-800 focus-visible:ring-cyan-500/40 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 sm:min-w-44"
        >
          <SelectValue placeholder="Todas las sucursales" />
        </SelectTrigger>
        <SelectContent align="start">
          <SelectItem value={ALL_BRANCHES_VALUE}>Todas las sucursales</SelectItem>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Link
        href="/admin/branches"
        aria-label="Administrar sucursales"
        title="Administrar sucursales"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-slate-600 outline-none transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-cyan-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <Settings2 aria-hidden="true" className="size-4" />
        <span className="sr-only">Administrar sucursales</span>
      </Link>
    </div>
  );
}
