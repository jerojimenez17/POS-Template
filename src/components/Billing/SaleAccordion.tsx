import { Eye } from "lucide-react";
import Link from "next/link";
import BillState from "@/models/BillState";
import BillingModal from "./BillingModal";
import React, { useEffect, useId, useRef, useState } from "react";
import PrintOptionsPopover from "./PrintOptionsPopover";
import { deleteOrderAction } from "@/actions/sales/update";
import DeleteButton from "../DeleteButton";
import { Session } from "next-auth";
import { formatLocalDate } from "@/utils/date";
import { toast } from "sonner";
import { formatInvoiceNumberFull } from "@/lib/utils/bill-type";
import { hasValidSalesPresentationCae } from "@/services/sales-document-classification";

interface props {
  sale: BillState;
  session: Session | null;
  qzTrayEnabled?: boolean;
}

const SaleAccordion = ({ sale, session, qzTrayEnabled }: props) => {
  const [openDelete, setOpenDelete] = useState(false);
  const [deleteSale, setDeleteSale] = useState<BillState>();
  const [openBilling, setOpenBilling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogTitleId = useId();

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;

    if (openDelete && !dialog.open) {
      dialog.showModal();
    } else if (!openDelete && dialog.open) {
      dialog.close();
    }
  }, [openDelete]);

  const handleDelete = async () => {
    if (!deleteSale) return;
    setDeleting(true);
    const result = await deleteOrderAction(deleteSale.id);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Venta eliminada");
    }
    setDeleting(false);
    setOpenDelete(false);
  };

  const saleDate = sale.date ? formatLocalDate(sale.date) : "";
  const sellerName = sale.seller.split("@")[0];
  const formattedTotal = sale.totalWithDiscount
    ? sale.totalWithDiscount.toLocaleString("es-AR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : sale.total;
  const invoiceNumber = hasValidSalesPresentationCae(sale.CAE)
    ? formatInvoiceNumberFull(sale.CAE?.nroComprobante, sale.ptoVenta ?? sale.CAE?.ptoVenta)
    : null;

  return (
    <tr className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-3 border-b border-slate-200 px-4 py-4 text-sm text-slate-700 last:border-b-0 dark:border-slate-700 dark:text-slate-200 md:table-row md:px-0 md:py-0 md:hover:bg-slate-50 dark:md:hover:bg-slate-800/60">
      <td className="order-1 block min-w-0 pr-2 align-middle md:table-cell md:px-4 md:py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {saleDate}
          </span>
          {invoiceNumber ? (
            <span className="break-all font-mono text-xs text-slate-600 dark:text-slate-300">
              {invoiceNumber}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setOpenBilling(true)}
              className="min-h-11 w-fit rounded-md border border-blue-700 bg-blue-700 px-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 hover:bg-blue-800 dark:border-blue-300 dark:bg-blue-300 dark:text-slate-950 dark:hover:bg-blue-200"
            >
              Facturar
            </button>
          )}
        </div>
      </td>

      <td className="order-3 col-span-2 block min-w-0 align-middle md:table-cell md:px-4 md:py-3">
        <dl className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
          <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300 md:hidden">
            Medio de pago:
          </dt>
          <dd className="break-words capitalize text-slate-700 dark:text-slate-200">
            {sale.paidMethod}
          </dd>
        </dl>
      </td>

      <td className="order-4 col-span-2 block min-w-0 align-middle md:table-cell md:px-4 md:py-3">
        <dl className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
          <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300 md:hidden">
            Vendedor:
          </dt>
          <dd className="min-w-0 break-all text-slate-700 dark:text-slate-200">
            {sellerName}
          </dd>
        </dl>
      </td>

      <td className="order-2 block min-w-0 text-right align-middle md:table-cell md:px-4 md:py-3">
        <span aria-hidden="true" className="sr-only">Total</span>
        <span className="font-semibold tabular-nums text-slate-950 dark:text-slate-50">
          ${formattedTotal}
        </span>
      </td>

      <td className="order-5 col-span-2 block min-w-0 align-middle md:table-cell md:px-4 md:py-3">
        <div className="flex min-w-0 items-center gap-1 md:justify-center md:gap-0.5">
          <Link
            href={`/sales/${sale.id}`}
            aria-label={`Ver detalle de venta ${saleDate}`}
            title="Ver Detalle"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-blue-300 md:min-h-10 md:min-w-10 md:px-2"
          >
            <Eye aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="md:sr-only">Detalle</span>
          </Link>
          <PrintOptionsPopover
            sale={sale}
            session={session}
            qzTrayEnabled={qzTrayEnabled}
            showLabel
          />
          <DeleteButton
            disable={session?.user?.email !== process.env.NEXT_PUBLIC_ADMIN_EMAIL}
            ariaLabel={`Borrar venta del ${saleDate}`}
            label="Borrar"
            labelClassName="md:hidden"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:text-red-300 dark:hover:bg-red-950/40 dark:focus-visible:outline-blue-300 md:min-h-10 md:min-w-10 md:px-1"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteSale(sale);
              setOpenDelete(true);
            }}
          />
        </div>
        <dialog
          ref={deleteDialogRef}
          aria-labelledby={deleteDialogTitleId}
          onClose={() => setOpenDelete(false)}
          className="fixed inset-0 m-auto max-h-[85vh] w-[min(90vw,32rem)] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-slate-950/50 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <h2
            id={deleteDialogTitleId}
            className="text-lg font-semibold text-slate-950 dark:text-slate-50"
          >
            Confirmar eliminación de venta
          </h2>
          <p className="mt-3 text-sm text-slate-700 dark:text-slate-200">
            Desea eliminar la venta?
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <form method="dialog">
              <button
                type="submit"
                value="cancel"
                autoFocus
                onClick={() => setOpenDelete(false)}
                className="min-h-11 min-w-24 rounded-md border border-slate-400 bg-white px-4 font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:focus-visible:outline-blue-300"
              >
                Cancelar
              </button>
            </form>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              aria-busy={deleting}
              className="min-h-11 min-w-24 rounded-md border border-red-800 bg-red-800 px-4 font-semibold text-white hover:bg-red-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-300 dark:bg-red-300 dark:text-slate-950 dark:hover:bg-red-200 dark:focus-visible:outline-blue-300"
            >
              {deleting ? "Eliminando…" : "Eliminar"}
            </button>
          </div>
        </dialog>
        <BillingModal
          open={openBilling}
          onOpenChange={setOpenBilling}
          sale={sale}
          onSuccess={() => {
            setOpenBilling(false);
          }}
        />
      </td>
    </tr>
  );
};

export default SaleAccordion;
