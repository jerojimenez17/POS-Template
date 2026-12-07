"use client";

import { useEffect, useMemo, useState } from "react";
import { ProductStockMode } from "@prisma/client";
import { toast } from "sonner";
import {
  adjustBranchProductStockAction,
  configureProductStockModeAction,
  getProductBranchStockStateAction,
  type ProductBranchStockState,
} from "@/actions/branches";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBranchContext } from "@/context/BranchContext";

interface BranchProductStockEditorProps {
  productId: string;
  onStockModeChange: (mode: ProductStockMode) => void;
  onBusinessTotalChange: (quantity: number) => void;
}

type StockSnapshot =
  | { key: string; data: ProductBranchStockState }
  | { key: string; error: string };

const formatQuantity = (value: number) => value.toLocaleString("es-AR", { maximumFractionDigits: 3 });

export function BranchProductStockEditor({ productId, onStockModeChange, onBusinessTotalChange }: BranchProductStockEditorProps) {
  const { featureEnabled, canSelect, scope, selectedBranchId, selectedBranchName } = useBranchContext();
  const [snapshot, setSnapshot] = useState<StockSnapshot | null>(null);
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [branchQuantity, setBranchQuantity] = useState<{ key: string; value: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showConsolidation, setShowConsolidation] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const key = `${productId}:${refreshVersion}`;
  const current = snapshot?.key === key ? snapshot : null;
  const data = current && "data" in current ? current.data : null;
  const error = current && "error" in current ? current.error : null;
  const loading = featureEnabled && canSelect && current === null;

  useEffect(() => {
    if (!featureEnabled || !canSelect) return;
    let active = true;
    const loadStock = async () => {
      try {
        const result = await getProductBranchStockStateAction(productId);
        if (!active) return;
        if ("error" in result) setSnapshot({ key, error: result.error });
        else setSnapshot({ key, data: result.data });
      } catch {
        if (active) setSnapshot({ key, error: "No se pudo consultar el stock del producto." });
      }
    };
    void loadStock();
    return () => {
      active = false;
    };
  }, [canSelect, featureEnabled, key, productId]);

  const activeBranches = useMemo(() => data?.branches.filter((branch) => branch.isActive) ?? [], [data?.branches]);
  const allocationTotal = activeBranches.reduce((sum, branch) => sum + Number(allocations[branch.id] || 0), 0);
  const allocationsComplete = activeBranches.length > 0
    && activeBranches.every((branch) => allocations[branch.id] !== undefined && allocations[branch.id].trim() !== "")
    && activeBranches.every((branch) => Number.isFinite(Number(allocations[branch.id])) && Number(allocations[branch.id]) >= 0)
    && Math.abs(allocationTotal - (data?.businessTotal ?? 0)) <= 0.0001;

  if (!featureEnabled || !canSelect) return null;

  const reload = () => setRefreshVersion((version) => version + 1);

  const handleConvertToBranchStock = async () => {
    if (!data || !allocationsComplete) return;
    setIsSaving(true);
    try {
      const result = await configureProductStockModeAction({
        productId,
        stockMode: ProductStockMode.BY_BRANCH,
        allocations: activeBranches.map((branch) => ({
          branchId: branch.id,
          quantity: Number(allocations[branch.id]),
        })),
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      onStockModeChange(ProductStockMode.BY_BRANCH);
      onBusinessTotalChange(data.businessTotal);
      setAllocations({});
      reload();
      toast.success("El stock ahora se controla por sucursal.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdjustBranchStock = async () => {
    if (!data || !selectedBranchId || !branchQuantity) return;
    const quantity = Number(branchQuantity.value);
    if (!branchQuantity.value.trim() || !Number.isFinite(quantity) || quantity < 0) {
      toast.error("Escribe una cantidad válida igual o mayor a cero.");
      return;
    }

    setIsSaving(true);
    try {
      const result = await adjustBranchProductStockAction({
        productId,
        branchId: selectedBranchId,
        mode: "set",
        quantity,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      onBusinessTotalChange(result.data.businessTotal);
      setBranchQuantity(null);
      reload();
      toast.success(`Stock actualizado en ${selectedBranchName ?? "la sucursal"}.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConsolidate = async () => {
    if (!data) return;
    setIsSaving(true);
    try {
      const result = await configureProductStockModeAction({
        productId,
        stockMode: ProductStockMode.SHARED,
        confirmConsolidation: true,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      onStockModeChange(ProductStockMode.SHARED);
      onBusinessTotalChange(data.businessTotal);
      setShowConsolidation(false);
      reload();
      toast.success("El stock volvió a compartirse entre el negocio.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="col-span-1 min-w-0 space-y-3 rounded-lg border border-cyan-200/70 bg-cyan-50/40 p-4 dark:border-cyan-900/60 dark:bg-cyan-950/20 @xl/product-form:col-span-2" aria-labelledby={`branch-stock-heading-${productId}`}>
      <div>
        <h3 id={`branch-stock-heading-${productId}`} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Stock por sucursal
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          El stock se comparte por defecto. Al distribuirlo, la suma de las sucursales conserva el total actual.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400" role="status">Cargando existencias…</p>
      ) : error ? (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>
      ) : data?.stockMode === ProductStockMode.SHARED ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white/70 p-3 dark:bg-slate-900/50">
            <p className="text-sm text-slate-700 dark:text-slate-200">Stock compartido: <strong>{formatQuantity(data.businessTotal)}</strong></p>
            <Button type="button" variant="outline" size="sm" onClick={() => setAllocations(Object.fromEntries(activeBranches.map((branch) => [branch.id, ""])))} disabled={isSaving || activeBranches.length === 0}>
              Distribuir por sucursal
            </Button>
          </div>
          {Object.keys(allocations).length > 0 && (
            <div className="space-y-3 rounded-md border border-slate-200 p-3 dark:border-slate-700">
              <p className="text-sm text-slate-700 dark:text-slate-200">
                Total actual: {formatQuantity(data.businessTotal)}. Reparte esa cantidad; no se copiará el total completo a cada sucursal.
              </p>
              <div className="grid gap-3 @lg/product-form:grid-cols-2">
                {activeBranches.map((branch) => (
                  <div key={branch.id} className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300" htmlFor={`allocation-${productId}-${branch.id}`}>
                      {branch.name}
                    </label>
                    <Input
                      id={`allocation-${productId}-${branch.id}`}
                      type="number"
                      min="0"
                      step="0.001"
                      inputMode="decimal"
                      value={allocations[branch.id] ?? ""}
                      onChange={(event) => setAllocations((currentAllocations) => ({ ...currentAllocations, [branch.id]: event.target.value }))}
                      disabled={isSaving}
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 dark:text-slate-300" aria-live="polite">
                  Distribuido: {formatQuantity(allocationTotal)} / {formatQuantity(data.businessTotal)}
                </p>
                <Button type="button" size="sm" onClick={handleConvertToBranchStock} disabled={isSaving || !allocationsComplete}>
                  {isSaving ? "Guardando…" : "Confirmar distribución"}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : data?.stockMode === ProductStockMode.BY_BRANCH ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white/70 p-3 dark:bg-slate-900/50">
            <p className="text-sm text-slate-700 dark:text-slate-200">Total del negocio: <strong>{formatQuantity(data.businessTotal)}</strong></p>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowConsolidation(true)} disabled={isSaving}>
              Volver a stock compartido
            </Button>
          </div>
          <ul className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white/70 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900/50">
            {data.branches.map((branch) => (
              <li key={branch.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                  {branch.name}{branch.isActive ? "" : " (inactiva)"}
                </span>
                <strong className="shrink-0 tabular-nums text-slate-900 dark:text-slate-100">{formatQuantity(branch.quantity ?? 0)}</strong>
              </li>
            ))}
          </ul>
          {scope === "branch" && selectedBranchId ? (
            <div className="flex min-w-0 flex-col gap-3 @xl/product-form:flex-row @xl/product-form:items-end">
              <div className="min-w-0 space-y-1.5 @xl/product-form:flex-1">
                <label htmlFor={`branch-stock-${productId}`} className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Cantidad en {selectedBranchName ?? "la sucursal"}
                </label>
                <Input
                  id={`branch-stock-${productId}`}
                  type="number"
                  min="0"
                  step="0.001"
                  inputMode="decimal"
                  value={branchQuantity?.key === key ? branchQuantity.value : String(data.branches.find((branch) => branch.id === selectedBranchId)?.quantity ?? 0)}
                  onChange={(event) => setBranchQuantity({ key, value: event.target.value })}
                  className="min-w-0"
                  disabled={isSaving}
                />
              </div>
              <Button type="button" className="@xl/product-form:shrink-0" onClick={handleAdjustBranchStock} disabled={isSaving || branchQuantity?.key !== key}>
                {isSaving ? "Guardando…" : "Guardar cantidad"}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300">Selecciona una sucursal concreta en el encabezado para ajustar su cantidad.</p>
          )}
        </div>
      ) : null}

      <AlertDialog open={showConsolidation} onOpenChange={setShowConsolidation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Consolidar stock</AlertDialogTitle>
            <AlertDialogDescription>
              Se conservará el total de {formatQuantity(data?.businessTotal ?? 0)} unidades y se eliminará su distribución actual por sucursal. No se transferirá mercadería entre locales.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={isSaving} onClick={(event) => {
              event.preventDefault();
              void handleConsolidate();
            }}>
              Consolidar stock
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
