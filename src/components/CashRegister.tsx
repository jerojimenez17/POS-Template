"use client";

import { useCallback, useState } from "react";
import AddButton from "@/components/AddButton";
import EditButton from "@/components/EditButton";
import CashAuditsPanel from "@/components/cashbox/CashAuditsPanel";
import CashDayPanel from "@/components/cashbox/CashDayPanel";
import CashMovementsPanel from "@/components/cashbox/CashMovementsPanel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Wallet } from "lucide-react";
import Link from "next/link";
import { Session } from "next-auth";

interface Props {
  session: Session | null;
}

const CashRegister = ({ session }: Props) => {
  const [refreshTotal, setRefreshTotal] = useState(0);
  const [openMovementInput, setOpenMovementInput] = useState<"ingreso" | "retiro" | null>(null);

  const refresh = useCallback(() => {
    setRefreshTotal((current) => current + 1);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-gray-900 pb-10">
      <header className="p-4 md:p-6 border-b bg-white dark:bg-gray-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/" title="Volver" aria-label="Volver al inicio">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Wallet className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Caja Registradora</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 hidden sm:block">Gestión de ingresos, retiros y balance diario.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
          <AddButton
            session={session}
            open={openMovementInput === "ingreso"}
            onOpenChange={(next) => setOpenMovementInput(next ? "ingreso" : null)}
            onSuccess={refresh}
          />
          <EditButton
            session={session}
            open={openMovementInput === "retiro"}
            onOpenChange={(next) => setOpenMovementInput(next ? "retiro" : null)}
            onSuccess={refresh}
          />
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto flex-1 px-4 md:px-6 py-6">
        <Tabs defaultValue="day" className="space-y-5">
          <TabsList className="grid w-full grid-cols-3 sm:w-auto">
            <TabsTrigger value="day">Caja del día</TabsTrigger>
            <TabsTrigger value="movements">Movimientos</TabsTrigger>
            <TabsTrigger value="audits">Arqueos</TabsTrigger>
          </TabsList>
          <TabsContent value="day" className="mt-0">
            <CashDayPanel refreshCount={refreshTotal} />
          </TabsContent>
          <TabsContent value="movements" className="mt-0">
            <CashMovementsPanel session={session} refreshCount={refreshTotal} onRefresh={refresh} />
          </TabsContent>
          <TabsContent value="audits" className="mt-0">
            <CashAuditsPanel />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default CashRegister;
