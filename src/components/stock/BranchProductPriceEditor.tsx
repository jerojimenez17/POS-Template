"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  getBranchProductPriceAction,
  resetBranchProductPriceAction,
  setBranchProductPriceAction,
  type BranchProductPriceState,
} from "@/actions/branches";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBranchContext } from "@/context/BranchContext";

interface BranchProductPriceEditorProps {
  productId: string;
}

type PriceSnapshot =
  | { key: string; data: BranchProductPriceState }
  | { key: string; error: string };

const formatPrice = (value: number) => value.toLocaleString("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function BranchProductPriceEditor({ productId }: BranchProductPriceEditorProps) {
  const { featureEnabled, canSelect, scope, selectedBranchId, selectedBranchName } = useBranchContext();
  const [snapshot, setSnapshot] = useState<PriceSnapshot | null>(null);
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const key = `${productId}:${selectedBranchId ?? "all"}:${refreshVersion}`;
  const current = snapshot?.key === key ? snapshot : null;
  const isLoading = featureEnabled && canSelect && scope === "branch" && current === null;
  const inputValue = draft?.key === key
    ? draft.value
    : current && "data" in current && current.data.overrideSalePrice !== null
      ? String(current.data.overrideSalePrice)
      : "";

  useEffect(() => {
    if (!featureEnabled || !canSelect || scope !== "branch" || !selectedBranchId) return;
    let active = true;
    const loadPrice = async () => {
      try {
        const result = await getBranchProductPriceAction(productId);
        if (!active) return;
        if ("error" in result) setSnapshot({ key, error: result.error });
        else setSnapshot({ key, data: result.data });
      } catch {
        if (active) setSnapshot({ key, error: "No se pudo consultar el precio de la sucursal." });
      }
    };
    void loadPrice();
    return () => {
      active = false;
    };
  }, [canSelect, featureEnabled, key, productId, scope, selectedBranchId]);

  if (!featureEnabled || !canSelect) return null;

  return (
    <section className="col-span-1 min-w-0 space-y-3 rounded-lg border border-cyan-200/70 bg-cyan-50/40 p-4 dark:border-cyan-900/60 dark:bg-cyan-950/20 @xl/product-form:col-span-2" aria-labelledby="branch-price-heading">
      <div>
        <h3 id="branch-price-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Precio por sucursal
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          El precio general no cambia. Sin un override, esta sucursal usa el precio general del producto.
        </p>
      </div>

      {scope !== "branch" || !selectedBranchId ? (
        <p className="text-sm text-slate-600 dark:text-slate-300">Selecciona una sucursal concreta en el encabezado para editar su precio.</p>
      ) : isLoading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400" role="status">Cargando precio de {selectedBranchName ?? "la sucursal"}…</p>
      ) : current && "error" in current ? (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">{current.error}</p>
      ) : current && "data" in current ? (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="min-w-0 w-full space-y-1.5">
            <label htmlFor={`branch-sale-price-${productId}`} className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Precio en {current.data.branchName}
            </label>
            <Input
              id={`branch-sale-price-${productId}`}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={inputValue}
              placeholder={formatPrice(current.data.globalSalePrice)}
              onChange={(event) => setDraft({ key, value: event.target.value })}
              disabled={isSaving}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {current.data.overrideSalePrice === null
                ? `Heredado del precio general: $${formatPrice(current.data.globalSalePrice)}`
                : `Precio general: $${formatPrice(current.data.globalSalePrice)}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={async () => {
                const salePrice = Number(inputValue);
                if (!inputValue.trim() || !Number.isFinite(salePrice) || salePrice < 0) {
                  toast.error("Escribe un precio válido igual o mayor a cero.");
                  return;
                }
                setIsSaving(true);
                try {
                  const result = await setBranchProductPriceAction({
                    productId,
                    branchId: current.data.branchId,
                    salePrice,
                  });
                  if ("error" in result) {
                    toast.error(result.error);
                    return;
                  }
                  setDraft(null);
                  setRefreshVersion((version) => version + 1);
                  toast.success(`Precio guardado para ${result.branchName}.`);
                } finally {
                  setIsSaving(false);
                }
              }}
              disabled={isSaving || !inputValue.trim()}
            >
              Guardar precio
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                setIsSaving(true);
                try {
                  const result = await resetBranchProductPriceAction({
                    productId,
                    branchId: current.data.branchId,
                  });
                  if ("error" in result) {
                    toast.error(result.error);
                    return;
                  }
                  setDraft(null);
                  setRefreshVersion((version) => version + 1);
                  toast.success(`Se usa nuevamente el precio general en ${result.branchName}.`);
                } finally {
                  setIsSaving(false);
                }
              }}
              disabled={isSaving || current.data.overrideSalePrice === null}
            >
              Usar precio general
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
