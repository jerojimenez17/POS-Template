"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Banknote, LockKeyhole, RefreshCw, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getActiveSession, getCashboxes, type CashBoxRecord, type CashboxSessionRecord } from "@/actions/cashbox";
import { getFilteredMovements } from "@/actions/movements";
import { OpenSessionModal } from "./OpenSessionModal";
import { CloseSessionButton } from "./CloseSessionButton";

const money = (value: number) =>
  `$${value.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Metric({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "green" | "red";
}) {
  const toneClass = tone === "green"
    ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30"
    : tone === "red"
      ? "border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30"
      : "border-border bg-card";

  return (
    <Card className={toneClass}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-black tracking-tight">{value}</p>
            {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
          </div>
          <div className="rounded-lg bg-background/80 p-2 text-muted-foreground shadow-sm">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function CashDayPanel({ refreshCount = 0 }: { refreshCount?: number }) {
  const [active, setActive] = useState<CashboxSessionRecord | null>(null);
  const [income, setIncome] = useState(0);
  const [withdrawals, setWithdrawals] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cashboxes, setCashboxes] = useState<CashBoxRecord[]>([]);
  const [selectedCashboxId, setSelectedCashboxId] = useState<string>("");
  const [openModal, setOpenModal] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getActiveSession();
      if (!result.success) {
        setError("error" in result ? result.error : "No se pudo consultar la caja.");
        return;
      }
      const session = result.data ?? null;
      setActive(session);

      const cashboxesResult = await getCashboxes();
      const availableCashboxes = cashboxesResult.success && Array.isArray(cashboxesResult.data)
        ? cashboxesResult.data
        : [];
      setCashboxes(availableCashboxes);
      setSelectedCashboxId((current) => {
        const preferred = session?.cashboxId ?? current;
        return availableCashboxes.some((cashbox) => cashbox.id === preferred)
          ? preferred
          : (availableCashboxes[0]?.id ?? "");
      });

      if (!session) {
        setIncome(0);
        setWithdrawals(0);
        return;
      }

      const sessionDate = format(new Date(session.startTime), "yyyy-MM-dd");
      const today = format(new Date(), "yyyy-MM-dd");
      const movements = await getFilteredMovements({
        fromDate: sessionDate,
        toDate: today,
        paymentMethod: "ALL",
      });
      if (!movements.success) {
        setError(movements.error);
        return;
      }
      const sessionMovements = movements.movements.filter(
        (movement) => movement.cashboxSessionId === session.id
          && ["efectivo", "deposito", "depósito", "retiro"].includes(
            (movement.paidMethod || "").toLowerCase(),
          ),
      );
      setIncome(sessionMovements.reduce((total, movement) => total + Math.max(0, movement.total), 0));
      setWithdrawals(sessionMovements.reduce((total, movement) => total + Math.max(0, -movement.total), 0));
    } catch {
      setError("No se pudo cargar la caja del día.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial synchronization with the active cashbox session.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh, refreshCount]);

  const currentBalance = active ? active.initialBalance + income - withdrawals : 0;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Caja del día</h2>
            <Badge variant={active ? "default" : "secondary"} className={active ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300" : ""}>
              {active ? "Abierta" : "Cerrada"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {active
              ? `Sesión iniciada ${format(new Date(active.startTime), "dd/MM/yyyy HH:mm")}.`
              : "Abrí una caja para comenzar a registrar ingresos y retiros."}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          {cashboxes.length > 1 && (
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              Caja asignada
              <select
                aria-label="Caja asignada"
                value={selectedCashboxId}
                onChange={(event) => setSelectedCashboxId(event.target.value)}
                disabled={Boolean(active)}
                title={active ? "Cerr? la caja para cambiar de caja." : "Eleg? la caja para abrir."}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-sm font-medium text-foreground shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                {cashboxes.map((cashbox) => (
                  <option key={cashbox.id} value={cashbox.id}>{cashbox.name}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
            </Button>
            {active ? (
              <CloseSessionButton hasActiveSession onClosed={() => void refresh()} />
            ) : (
              <Button size="sm" onClick={() => setOpenModal(true)} disabled={!selectedCashboxId}>
                <LockKeyhole className="mr-2 h-4 w-4" /> Abrir caja
              </Button>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>Reintentar</Button>
        </div>
      )}

      {!active && !loading && !error ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Wallet className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-semibold">No hay una caja abierta</p>
          <p className="mt-1 text-sm text-muted-foreground">Abrí la caja para empezar el día.</p>
          <Button className="mt-4" onClick={() => setOpenModal(true)}>Abrir caja</Button>
        </div>
      ) : active ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Saldo inicial" value={money(active.initialBalance)} icon={Wallet} />
            <Metric label="Ingresos" value={money(income)} hint="Efectivo + dep?sitos" icon={TrendingUp} tone="green" />
            <Metric label="Retiros" value={money(withdrawals)} hint="Efectivo + retiros" icon={TrendingDown} tone="red" />
            <Metric label="Saldo actual" value={money(currentBalance)} hint="Efectivo disponible" icon={Banknote} />
          </div>
          <Card>
            <CardContent className="flex flex-col gap-2 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">{active.cashbox?.name ?? "Caja principal"}</p>
                <p className="text-xs text-muted-foreground">
                  La caja del d?a incluye efectivo y movimientos manuales de ingreso/retiro. Las tarjetas y otros medios quedan en Movimientos.
                </p>
              </div>
              <span className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Solo efectivo</span>
            </CardContent>
          </Card>
        </>
      ) : null}

      {openModal && (
        <OpenSessionModal
          isOpen
          cashboxId={selectedCashboxId || undefined}
          onClose={() => setOpenModal(false)}
          onSuccess={() => void refresh()}
        />
      )}
    </div>
  );
}
