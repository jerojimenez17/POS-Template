"use client";

import { useState } from "react";
import { openSession } from "@/actions/cashbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { parsePlanError } from "@/lib/plan-error";
import { FeatureBlockedModal } from "@/components/ui/feature-blocked-modal";
import { useCashbox } from "@/context/CashboxContext";

export const OpenSessionModal = ({ 
  isOpen, 
  onClose,
  onSuccess,
  cashboxId,
}: { 
  isOpen: boolean; 
  onClose: () => void;
  onSuccess?: () => void;
  cashboxId?: string;
}) => {
  const [initialBalance, setInitialBalance] = useState("");
  const [loading, setLoading] = useState(false);
  const [planError, setPlanError] = useState<ReturnType<typeof parsePlanError> | null>(null);
  const router = useRouter();
  const { setHasActiveSession } = useCashbox();

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    const amount = parseFloat(initialBalance);
    if (isNaN(amount) || amount < 0) {
      toast.error("Monto inicial inválido");
      setLoading(false);
      return;
    }

    const result = await openSession(amount, cashboxId);
    
    if ('error' in result && result.error) {
      const parsed = parsePlanError(result.error);
      if (parsed.isPlanError) {
        setPlanError(parsed);
      } else {
        toast.error(result.error);
      }
    } else {
      setHasActiveSession(true);
      setInitialBalance("");
      onSuccess?.();
      onClose();
      router.refresh();
    }
    
    setLoading(false);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="sm:max-w-[425px]">        <DialogHeader>
          <DialogTitle>Apertura de Caja</DialogTitle>
          <DialogDescription>
            Inicie una nueva sesión de caja ingresando el monto inicial en efectivo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleOpenSession} className="space-y-4 pt-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Monto Inicial (Efectivo)</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              required
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              placeholder="0.00"
              autoFocus
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Abriendo..." : "Abrir Sesión"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>

      <FeatureBlockedModal
        open={!!planError}
        onOpenChange={(open) => { if (!open) setPlanError(null); }}
        variant={planError?.variant ?? "feature"}
        feature={planError?.feature}
        resource={planError?.resource}
        limitValue={planError?.limitValue}
      />
    </>
  );
};
