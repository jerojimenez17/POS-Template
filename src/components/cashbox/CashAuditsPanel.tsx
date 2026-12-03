"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCashboxSessions, getCashboxes, type CashboxSessionRecord } from "@/actions/cashbox";
import type { ZReport } from "@/types/cashbox";

const money = (value: number) =>
  `$${value.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type AuditRow = CashboxSessionRecord & {
  cashboxName: string;
  report: ZReport | null;
};

export default function CashAuditsPanel() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    // This effect owns the async read lifecycle for this panel.
    /* eslint-disable react-hooks/set-state-in-effect */
    let active = true;
    setLoading(true);
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */

    getCashboxes()
      .then(async (cashboxesResult) => {
        if (!cashboxesResult.success || !Array.isArray(cashboxesResult.data)) {
          throw new Error("error" in cashboxesResult ? cashboxesResult.error : "No se pudieron cargar las cajas.");
        }
        const sessions = await Promise.all(
          cashboxesResult.data.map(async (cashbox) => {
            const result = await getCashboxSessions(cashbox.id);
            if (!result.success || !Array.isArray(result.data)) return [];
            return result.data.map((session) => ({
              ...session,
              cashboxName: cashbox.name,
              report: session.zReport as ZReport | null,
            }));
          }),
        );
        if (!active) return;
        setRows(
          sessions
            .flat()
            .filter((row) => row.status === "CLOSED" && row.report)
            .sort((left, right) => new Date(right.endTime ?? right.startTime).getTime() - new Date(left.endTime ?? left.startTime).getTime()),
        );
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "No se pudieron cargar los arqueos.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [reload]);

  return (
    <div className="space-y-4">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <History className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-lg font-bold">Arqueos de caja</h2>
            <p className="text-sm text-muted-foreground">Sesiones cerradas, importes esperados y diferencias.</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
        </Button>
      </section>

      {error && <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p>}

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha de cierre</TableHead>
              <TableHead>Caja</TableHead>
              <TableHead className="text-right">Esperado</TableHead>
              <TableHead className="text-right">Declarado</TableHead>
              <TableHead className="text-right">Diferencia</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">Cargando arqueos…</TableCell></TableRow>
            ) : rows.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No hay arqueos cerrados todavía.</TableCell></TableRow>
            ) : rows.map((row) => {
              const report = row.report!;
              return (
                <TableRow key={row.id}>
                  <TableCell>{format(new Date(row.endTime ?? row.startTime), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell className="font-medium">{row.cashboxName}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(report.expectedFinalBalance)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(report.declaredFinalBalance)}</TableCell>
                  <TableCell className={`text-right font-bold tabular-nums ${report.difference === 0 ? "text-emerald-600" : report.difference > 0 ? "text-blue-600" : "text-rose-600"}`}>
                    {report.difference > 0 ? "+" : ""}{money(report.difference)}
                  </TableCell>
                  <TableCell><Badge variant="secondary">Cerrada</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
