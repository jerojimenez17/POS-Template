"use client";
import React, { useContext, useEffect, useState } from "react";
import FilterSwitch from "./FilterSwitch";
import { FiltersContext } from "@/context/FiltersContext/FiltersContext";
import DatePicker from "react-datetime";
import "react-datetime/css/react-datetime.css";
import CalendarIcon from "./CalendarIcon";
import Select from "./Select";
import { getUniqueSellersAction } from "@/actions/sales/unique-sellers";

const FilterBillPanel = () => {
  const {
    filtersState,
    switchAhora3,
    switchEfectivo,
    switchAhora6,
    switchDebito,
    switchRemito,
    switchCuentaDNI,
    switchFacturaC,
    switchTransferencia,
    switchUnPago,
    startDate,
    disableSeller,
    seller,
    endDate,
  } = useContext(FiltersContext);

  const [sellers, setSellers] = useState<string[]>([]);
  
  // // Compute default seller synchronously during render (derived from props)
  // const defaultSeller = session?.user?.email && session.user.email !== process.env.NEXT_PUBLIC_ADMIN_EMAIL 
  //   ? session.user.email 
  //   : undefined;

  useEffect(() => {
    // Vercel Best Practice (client-side data fetching bottleneck fixed):
    // Only fetch unique sellers, not all sales.
    getUniqueSellersAction().then((uniqueSellers) => {
      setSellers(uniqueSellers);
    });
  }, []);

  return (
    <section
      aria-labelledby="sales-filters-heading"
      className="mb-8 w-full min-w-0"
    >
      <h2
        id="sales-filters-heading"
        className="mb-4 text-xl font-semibold tracking-tight text-[#142438] dark:text-slate-100"
      >
        Filtros de ventas
      </h2>
      <search
        aria-labelledby="sales-filters-heading"
        className="block min-w-0 border-y border-[#d9e2ea] bg-white dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-5 p-4 sm:p-6 xl:grid-cols-[minmax(11rem,0.8fr)_minmax(13rem,0.9fr)_minmax(15rem,1fr)_minmax(17rem,1.2fr)]">
          <div className="min-w-0 border-b border-slate-200 pb-5 dark:border-slate-700 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-6">
            <label
              className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              htmlFor="SellersSelector"
            >
              Vendedor
            </label>
            <div className="min-w-0 rounded-md focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 dark:focus-within:outline-blue-300 [&_select]:w-full [&_select]:max-w-full [&_select]:min-w-0 [&_select]:text-base dark:[&_select]:border-b-slate-500 dark:[&_select]:bg-slate-900 dark:[&_select]:text-slate-100">
              <Select
                active={true}
                value={filtersState.Seller.filter}
                options={sellers}
                handleChange={(e) => {
                  if (e.target.value === "Seleccionar Vendedor") {
                    disableSeller();
                  } else {
                    seller(e.target.value);
                  }
                }}
                id="SellersSelector"
                defaultValue="Seleccionar Vendedor"
              />
            </div>
          </div>

          <fieldset className="min-w-0 border-b border-slate-200 pb-5 dark:border-slate-700 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-6">
            <legend className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Tipo de comprobante
            </legend>
            <div className="flex flex-wrap gap-2">
              <FilterSwitch
                text="Facturas"
                handleClick={() => switchFacturaC()}
                active={filtersState.FacturaC.active}
              />
              <FilterSwitch
                text="Remitos"
                handleClick={() => switchRemito()}
                active={filtersState.Remito.active}
              />
            </div>
          </fieldset>

          <fieldset className="min-w-0 border-b border-slate-200 pb-5 dark:border-slate-700 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-6">
            <legend className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Rango de fechas
            </legend>
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex min-w-0 flex-col gap-1 rounded-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 dark:focus-within:outline-blue-300">
                <label
                  className="text-sm text-slate-700 dark:text-slate-300"
                  htmlFor="dateStartPicker"
                >
                  Fecha desde
                </label>
                <div className="flex min-w-0 items-center gap-2 rounded-md border border-slate-500 bg-white px-3 py-2 text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100">
                  <DatePicker
                    value={filtersState.startDate.date}
                    locale="es"
                    onChange={(e) => {
                      startDate(new Date(e.toString()));
                    }}
                    input={true}
                    inputProps={{
                      id: "dateStartPicker",
                      className:
                        "min-h-11 min-w-0 w-full bg-transparent text-base text-slate-900 outline-none dark:text-slate-100",
                    }}
                    className="min-w-0 grow"
                  />
                  <span aria-hidden="true">
                    <CalendarIcon className="shrink-0 text-slate-600 dark:brightness-0 dark:invert" />
                  </span>
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-1 rounded-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 dark:focus-within:outline-blue-300">
                <label
                  className="text-sm text-slate-700 dark:text-slate-300"
                  htmlFor="dateEndPicker"
                >
                  Fecha hasta
                </label>
                <div className="flex min-w-0 items-center gap-2 rounded-md border border-slate-500 bg-white px-3 py-2 text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100">
                  <DatePicker
                    locale="es"
                    onChange={(e) => {
                      endDate(new Date(e.toString()));
                    }}
                    value={new Date(filtersState.endDate.date)}
                    input={true}
                    inputProps={{
                      id: "dateEndPicker",
                      className:
                        "min-h-11 min-w-0 w-full bg-transparent text-base text-slate-900 outline-none dark:text-slate-100",
                    }}
                    className="min-w-0 grow"
                  />
                  <span aria-hidden="true">
                    <CalendarIcon className="shrink-0 text-slate-600 dark:brightness-0 dark:invert" />
                  </span>
                </div>
              </div>
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Medios de pago
            </legend>
            <div className="flex flex-wrap gap-2">
              <FilterSwitch
                text="Efectivo"
                handleClick={() => switchEfectivo()}
                active={filtersState.Efectivo.active}
              />
              <FilterSwitch
                text="Debito"
                handleClick={() => switchDebito()}
                active={filtersState.Debito.active}
              />
              <FilterSwitch
                text="Un Pago"
                handleClick={() => switchUnPago()}
                active={filtersState.UnPago.active}
              />
              <FilterSwitch
                text="Ahora 3"
                handleClick={() => switchAhora3()}
                active={filtersState.Ahora3.active}
              />
              <FilterSwitch
                text="Ahora 6"
                handleClick={() => switchAhora6()}
                active={filtersState.Ahora6.active}
              />
              <FilterSwitch
                text="Cuenta DNI"
                handleClick={() => switchCuentaDNI()}
                active={filtersState.CuentaDNI.active}
              />
              <FilterSwitch
                text="Transferencia"
                handleClick={() => switchTransferencia()}
                active={filtersState.Transferencia.active}
              />
            </div>
          </fieldset>
        </div>
      </search>
    </section>
  );
};

export default FilterBillPanel;
