"use client";
import React, { ReactElement, useEffect, useReducer, useRef } from "react";
import { BillContext } from "./BillContext";
import { BillReducer } from "./BillReducer";
import BillState from "@/models/BillState";
import Product from "@/models/Product";
import { PrintMode } from "./BillContext";
import type { BillAction } from "./billActions";
import { normalizeBillType } from "@/utils/billing";
import BillTypes from "@/models/billType";
import { getBillRowId } from "@/utils/bill-row";
import { parseBillDraftProducts, serializeBillDraftProducts } from "@/utils/bill-draft-storage";

const INITIAL_STATE: BillState = {
  twoMethods: false,
  id: "",
  products: [],
  total: 0,
  totalWithDiscount: 0,
  discount: 0,
  seller: "",
  typeDocument: "",
  documentNumber: 0,
  IVACondition: "Consumidor Final",
  clientIvaCondition: "Consumidor Final",
  paidMethod: "Efectivo",
  nroAsociado: 0,
  billType: BillTypes.B,
  pago: false,
  entrega: 0,
  CAE: { CAE: "", nroComprobante: 0, vencimiento: "", qrData: "" },
  date: new Date(),
};

interface props {
  children: ReactElement | ReactElement[];
  initialBillType?: string;
  defaultPtoVenta?: number;
  qzTrayEnabled?: boolean;
  draftStorageKey?: string;
}

const BillProvider = ({
  children,
  initialBillType,
  defaultPtoVenta,
  qzTrayEnabled = false,
  draftStorageKey,
}: props) => {
  // /newBill supplies the business-derived type explicitly. Standalone and
  // unknown paths use the new-sale Factura B fallback.
  const effectiveInitialBillType = normalizeBillType(initialBillType, BillTypes.B);
  const getInitialState = (): BillState => ({
    ...INITIAL_STATE,
    billType: effectiveInitialBillType,
  });
  const [BillState, reducerDispatch] = useReducer(BillReducer, undefined, getInitialState);
  const [restoredDraftKey, setRestoredDraftKey] = React.useState<string | null>(null);
  const dispatch = (action: BillAction) => {
    if (action.type === "removeAll" && action.defaultBillType === undefined) {
      reducerDispatch({ ...action, defaultBillType: effectiveInitialBillType, defaultPtoVenta });
      return;
    }
    reducerDispatch(action);
  };

  useEffect(() => {
    if (!draftStorageKey) return;

    try {
      const serializedDraft = window.sessionStorage.getItem(draftStorageKey);
      if (serializedDraft) {
        const products = parseBillDraftProducts(serializedDraft);
        if (products && products.length > 0) {
          reducerDispatch({ type: "restoreProducts", payload: products });
        } else {
          window.sessionStorage.removeItem(draftStorageKey);
        }
      }
    } catch (error) {
      console.warn("Unable to restore the current bill draft:", error);
    } finally {
      // Mark the external storage read complete before the save effect runs.
      setRestoredDraftKey(draftStorageKey);
    }
  }, [draftStorageKey, reducerDispatch]);

  useEffect(() => {
    if (!draftStorageKey || restoredDraftKey !== draftStorageKey) return;

    try {
      if (BillState.products.length === 0) {
        window.sessionStorage.removeItem(draftStorageKey);
      } else {
        window.sessionStorage.setItem(
          draftStorageKey,
          serializeBillDraftProducts(BillState.products)
        );
      }
    } catch (error) {
      console.warn("Unable to save the current bill draft:", error);
    }
  }, [BillState.products, draftStorageKey, restoredDraftKey]);

  const [printMode, setPrintMode] = React.useState<PrintMode>("thermal");
  const [qzTrayActive, setQzTrayActive] = React.useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("qzTrayActive");
      return saved !== null ? saved === "true" : qzTrayEnabled;
    }
    return qzTrayEnabled;
  });
  const onOrderResetRef = useRef<(() => void) | null>(null);
  const billTypeRef = useRef(effectiveInitialBillType);
  const [focusPriceProductId, setFocusPriceProductId] = React.useState<string | null>(null);

  const handleSetQzTrayActive = (active: boolean) => {
    setQzTrayActive(active);
    localStorage.setItem("qzTrayActive", String(active));
  };

  useEffect(() => {
    reducerDispatch({ type: "date", payload: new Date() });
  }, []);

  const addItem = (product: Product) => {
    dispatch({ type: "addItem", payload: product });
  };

  const addIndependentItem = (product: Product) => {
    dispatch({ type: "addIndependentItem", payload: product });
  };

  const removeItem = (product: Product) => {
    dispatch({ type: "removeItem", payload: { id: getBillRowId(product) } });
  };

  const values = {
    BillState: BillState,
    dispatch: dispatch,
    addItem: addItem,
    addIndependentItem: addIndependentItem,
    removeItem: removeItem,
    onOrderResetRef: onOrderResetRef,
    initialBillType: effectiveInitialBillType,
    defaultPtoVenta,
    billTypeRef,
    printMode: printMode,
    setPrintMode: setPrintMode,
    qzTrayActive: qzTrayActive,
    setQzTrayActive: handleSetQzTrayActive,
    focusPriceProductId,
    setFocusPriceProductId,
  };
  return <BillContext.Provider value={values}>{children}</BillContext.Provider>;
};

export default BillProvider;
