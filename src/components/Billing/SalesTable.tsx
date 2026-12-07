"use client";
import React, { useContext, useEffect, useState } from "react";
import BillState from "@/models/BillState";
import SaleAccordion from "./SaleAccordion";
import { FiltersContext } from "@/context/FiltersContext/FiltersContext";
import PrintableTable from "./PrintableTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./../ui/select";
import { Button } from "./../ui/button";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { pusherClient } from "@/lib/pusher-client";
import { getSalesAction } from "@/actions/sales/get-sales";
import { serializeSalesFilters } from "./serialize-sales-filters";

import { Session } from "next-auth";

interface props {
  sales: BillState[];
  nextCursor: string | null;
  session: Session | null;
  qzTrayEnabled?: boolean;
}

const dedupe = (items: BillState[]): BillState[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
};

const SalesTable = ({ sales = [], nextCursor: initialCursor, session, qzTrayEnabled = false }: props) => {
  const user = session?.user;
  const [printTrigger, setPrintTrigger] = useState(0);
  const [externalState] = useState<BillState>();

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [liveSales, setLiveSales] = useState<BillState[]>(sales);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [hasMore, setHasMore] = useState(initialCursor !== null);
  const [loadingResults, setLoadingResults] = useState(
    sales.length === 0 && initialCursor === null,
  );
  const [loadingMore, setLoadingMore] = useState(false);

  const { filtersState, seller } = useContext(FiltersContext);
  const filters = React.useMemo(() => serializeSalesFilters(filtersState), [filtersState]);
  const filterSnapshot = React.useMemo(() => JSON.stringify(filters), [filters]);
  const snapshotRef = React.useRef(filterSnapshot);
  const initialQueryRef = React.useRef(false);
  const requestRef = React.useRef(0);
  useEffect(() => {
    if (user?.email !== process.env.ADMIN_EMAIL && user?.email) {
      seller(user.email);
    }
  }, [user, seller]);

  useEffect(() => {
    // The live list is local state because it is also updated by the Pusher subscription.
    requestRef.current += 1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingMore(false);
    setLiveSales(sales);
    setCursor(initialCursor);
    setHasMore(initialCursor !== null);
    setCurrentPage(1);
  }, [sales, initialCursor]);

  useEffect(() => {
    if (session?.user?.businessId) {
      const channelName = `orders-${session.user.businessId}`;
      const channel = pusherClient.subscribe(channelName);
      
      const handleUpdate = async () => {
        const requestId = ++requestRef.current;
        setLoadingMore(false);
        try {
          const result = await getSalesAction({ cursor: undefined, filters });
          if (requestId !== requestRef.current) return;
          if (result) {
            setLiveSales(dedupe(result.sales));
            setCursor(result.nextCursor);
            setHasMore(result.nextCursor !== null);
            setCurrentPage(1);
          }
        } finally {
          if (requestId === requestRef.current) setLoadingResults(false);
        }
      };

      channel.bind("orders-update", handleUpdate);

      return () => {
        channel.unbind("orders-update", handleUpdate);
      };
    }
  }, [session?.user?.businessId, filters]);

  useEffect(() => {
    // The page intentionally does not provide server-rendered sales. The
    // initial request must be made here, after FiltersContext is available,
    // rather than reusing an unfiltered server response.
    const requiresSellerScope = Boolean(user?.email && user.email !== process.env.ADMIN_EMAIL);
    const sellerScopeReady = !requiresSellerScope || filters.seller === user?.email;
    const needsInitialQuery = !initialQueryRef.current && sales.length === 0 && initialCursor === null && sellerScopeReady;
    if (!needsInitialQuery && snapshotRef.current === filterSnapshot) return;
    initialQueryRef.current = true;
    snapshotRef.current = filterSnapshot;
    const requestId = ++requestRef.current;
    setLoadingResults(true);
    setLoadingMore(false);
    setCurrentPage(1);
    void getSalesAction({ cursor: undefined, filters }).then((result) => {
      if (requestId !== requestRef.current) return;
      setLiveSales(dedupe(result.sales));
      setCursor(result.nextCursor);
      setHasMore(result.nextCursor !== null);
    }).catch((error: unknown) => {
      console.error("Error loading filtered sales:", error);
    }).finally(() => {
      if (requestId === requestRef.current) setLoadingResults(false);
    });
    return () => { requestRef.current += 1; };
  }, [filterSnapshot, filters, initialCursor, sales.length, user?.email]);

  const handleLoadMore = async () => {
    if (!cursor || loadingMore) return;
    const requestId = requestRef.current;
    setLoadingMore(true);
    try {
      const result = await getSalesAction({ cursor, filters });
      if (requestId !== requestRef.current) return;
      if (result.sales.length > 0) {
        setLiveSales((prev) => dedupe([...prev, ...result.sales]));
        setCursor(result.nextCursor);
        setHasMore(result.nextCursor !== null);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error("Error loading more sales:", error);
    } finally {
      if (requestId === requestRef.current) setLoadingMore(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentPage(1);
  }, [filtersState, itemsPerPage]);

  const total = React.useMemo(() => {
    return liveSales.reduce((acc, sale) => acc + (sale.totalWithDiscount || 0), 0);
  }, [liveSales]);

  const totalPages = Math.ceil(liveSales.length / itemsPerPage);
  const currentSales = React.useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return liveSales.slice(startIndex, startIndex + itemsPerPage);
  }, [liveSales, currentPage, itemsPerPage]);

  return (
    <section
      aria-labelledby="sales-results-heading"
      className="w-full min-w-0"
    >
      <div className="mb-12 flex min-w-0 w-full flex-col text-left text-[#142438] dark:text-slate-100">
        <header className="mb-4 flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-[#d9e2ea] pb-4 dark:border-slate-700">
          <h2
            id="sales-results-heading"
            className="text-xl font-semibold tracking-tight text-[#142438] dark:text-slate-100 sm:text-2xl"
          >
            Resultados de ventas
          </h2>
          <div className="flex items-baseline gap-3 tabular-nums">
            <span className="text-sm font-medium text-[#526579] dark:text-slate-300">
              Total cargado
            </span>
            <p className="text-lg font-semibold text-[#142438] dark:text-slate-50 sm:text-xl">
              $
              {total.toLocaleString("es-AR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        </header>
        <div className="mb-5 w-full min-w-0 overflow-hidden border-y border-[#d9e2ea] bg-white dark:border-slate-700 dark:bg-slate-900">
          {loadingResults && (
            <p
              role="status"
              aria-live="polite"
              className="border-b border-blue-200 bg-blue-50 px-4 py-3 text-left text-sm font-medium text-blue-950 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-100"
            >
              {liveSales.length > 0
                ? "Cargando resultados actualizados…"
                : "Cargando ventas…"}
            </p>
          )}
          <div
            role="region"
            aria-label="Tabla de resultados de ventas"
            aria-describedby="sales-results-scroll-hint"
            aria-busy={loadingResults || loadingMore}
            tabIndex={0}
            className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300"
          >
            <p
              id="sales-results-scroll-hint"
              className="sr-only border-b border-slate-200 px-4 py-2 text-left text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300 md:not-sr-only xl:sr-only"
            >
              En pantallas medianas, desplazate horizontalmente dentro de esta tabla para consultar todas las columnas.
            </p>
            <table className="block w-full min-w-0 text-left text-sm md:table md:min-w-[720px]">
              <caption className="sr-only">Resultados de ventas</caption>
              <thead className="sr-only md:not-sr-only">
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <th scope="col" aria-label="Venta" className="px-4 py-3">
                    Venta
                    <span aria-hidden="true" className="sr-only">Fecha</span>
                    <span aria-hidden="true" className="sr-only">Comprobante</span>
                  </th>
                  <th scope="col" aria-label="Medio de pago" className="px-4 py-3">
                    Medio de pago
                    <span aria-hidden="true" className="sr-only">Medio Pago</span>
                  </th>
                  <th scope="col" aria-label="Vendedor" className="px-4 py-3">
                    Vendedor
                  </th>
                  <th scope="col" aria-label="Importe" className="px-4 py-3 text-right">
                    Importe
                    <span aria-hidden="true" className="sr-only">Total</span>
                  </th>
                  <th scope="col" aria-label="Acciones" className="px-4 py-3 text-center">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {currentSales.map((sale) => (
                    <SaleAccordion
                      key={sale.id}
                      session={session}
                      sale={{ ...sale, seller: sale.seller ?? "" }}
                      qzTrayEnabled={qzTrayEnabled}
                    />
                ))}
                {!loadingResults && currentSales.length === 0 && (
                  <tr className="block md:table-row">
                    <td
                      colSpan={5}
                      className="block px-4 py-10 text-center text-sm text-slate-600 dark:text-slate-300 md:table-cell"
                    >
                      <p role="status">
                        No se encontraron ventas con los filtros actuales.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {hasMore && (
            <div className="flex flex-col items-center gap-2 border-t border-slate-200 py-3 dark:border-slate-700">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="min-h-11 gap-2 border-slate-400 text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300"
              >
                <ChevronDown
                  aria-hidden="true"
                  className="h-4 w-4"
                />
                {loadingMore ? "Cargando más ventas…" : "Cargar más"}
              </Button>
              {loadingMore && (
                <p role="status" aria-live="polite" className="sr-only">
                  Cargando más ventas…
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-start justify-between gap-4 border-y border-[#d9e2ea] bg-white px-4 py-4 dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <label htmlFor="sales-page-size" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Filas por página
            </label>
            <Select
              value={itemsPerPage.toString()}
              onValueChange={(value) => setItemsPerPage(Number(value))}
            >
              <SelectTrigger
                id="sales-page-size"
                aria-label="Filas por página"
                className="h-11 w-[76px] border-slate-400 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
               Página {currentPage} de {totalPages || 1}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Página anterior"
                 className="h-11 w-11 border-slate-400 text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Página siguiente"
                 className="h-11 w-11 border-slate-400 text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300"
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage >= totalPages}
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        <PrintableTable
          className="hidden print:block"
          printTrigger={printTrigger}
          session={session}
          externalState={externalState}
          handleClose={() => setPrintTrigger(0)}
        />
      </div>
    </section>
  );
};

export default SalesTable;
