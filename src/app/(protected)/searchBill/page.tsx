import FilterBillPanel from "@/components/Billing/FilterBillPanel";
import SalesTable from "@/components/Billing/SalesTable";
import { auth } from "../../../../auth";
import { Suspense } from "react";
import { getBusinessPrintSettingsAction } from "@/actions/business-print-settings";

export const dynamic = 'force-dynamic';

const SearchBillContent = async () => {
  const [session, printSettings] = await Promise.all([
    auth(),
    getBusinessPrintSettingsAction(),
  ]);
  const qzTrayEnabled = "qzTray" in printSettings ? printSettings.qzTray : false;

  return (
    <main className="mx-auto mb-10 flex min-h-full w-full min-w-0 max-w-7xl flex-col bg-[#f7f9fc] px-4 py-6 text-[#142438] dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-8">
      <header className="mb-7 border-b border-[#d9e2ea] pb-5 dark:border-slate-700 sm:mb-8 sm:pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[#142438] dark:text-slate-50 sm:text-4xl">
          Buscar ventas
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#526579] dark:text-slate-300">
          Consultá comprobantes, medios de pago y totales de ventas.
        </p>
      </header>
      <FilterBillPanel />
      <div className="w-full min-w-0">
        {/* SalesTable owns the first query so it can use the hydrated filter snapshot. */}
        <SalesTable sales={[]} nextCursor={null} session={session} qzTrayEnabled={qzTrayEnabled} />
      </div>
    </main>
  );
};

const SearchBillPage = () => {
  return (
    <div className="h-full min-w-0 bg-[#f7f9fc] dark:bg-slate-950">
      <Suspense fallback={
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          <span
            aria-hidden="true"
            className="size-9 animate-spin rounded-full border-[3px] border-blue-700 border-t-transparent motion-reduce:animate-none dark:border-blue-300 dark:border-t-transparent"
          />
          <span>Cargando ventas…</span>
        </div>
      }>
        <SearchBillContent />
      </Suspense>
    </div>
  );
};

export default SearchBillPage;
