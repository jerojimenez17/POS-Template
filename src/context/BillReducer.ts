import BillState from "@/models/BillState";
import Product from "@/models/Product";
import type { BillAction } from "./billActions";
import BillTypes from "@/models/billType";
import { getBillRowId } from "@/utils/bill-row";

export const BillReducer = (
  state: BillState,
  action: BillAction
): BillState => {
  switch (action.type) {
    case "addItem": {
      const isPresent = state.products.find(
        (product) => product.id === action.payload.id && !product.cartRowId
      );
      let updatedProducts;
      if (isPresent) {
        updatedProducts = state.products.map((product) => {
          if (product.id === action.payload.id && !product.cartRowId) {
            return { ...product, amount: product.amount + action.payload.amount };
          }
          return product;
        });
      } else {
        updatedProducts = state.products.concat({ ...action.payload });
      }
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;
      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    case "addIndependentItem": {
      const updatedProducts = state.products.concat({ ...action.payload });
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;
      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    case "addUnit": {
      const updatedProducts = state.products.map((product) => {
        if (getBillRowId(product) === getBillRowId(action.payload)) {
          return { ...product, amount: product.amount + 1 };
        }
        return product;
      });
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;
      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    case "removeUnit": {
      const updatedProducts = state.products.map((product) => {
        if (getBillRowId(product) === action.payload.id && product.amount > 1) {
          return { ...product, amount: product.amount - 1 };
        }
        return product;
      });
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;
      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    case "removeItem": {
      const updatedProducts = state.products.filter(
        (product) => getBillRowId(product) !== action.payload.id
      );
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;
      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    case "removeAll":
      return {
        products: [],
        id: "",
        total: 0,
        totalWithDiscount: 0,
        discount: 0,
        seller: "",
        date: new Date(),
        documentNumber: 0,
        typeDocument: "",
        IVACondition: "Consumidor Final",
        clientIvaCondition: "Consumidor Final",
        paidMethod: "Efectivo",
        twoMethods: false,
        totalSecondMethod: 0,
        pago: false,
        entrega: 0,
        nroAsociado: 0,
        billType: action.defaultBillType ?? BillTypes.B,
        ptoVenta: action.defaultPtoVenta ?? 12,
        CAE: { CAE: "", nroComprobante: 0, vencimiento: "", qrData: "" },
      };
    case "changePrice":
      return {
        ...state,
        products: state.products.map(({ ...product }) => {
          if (getBillRowId(product) === getBillRowId(action.payload)) {
            product.price = action.payload.price;
          }

          return product;
        }),
      };
    case "changeUnit": {
      const updatedProducts = state.products.map((product) => {
        if (getBillRowId(product) === getBillRowId(action.payload)) {
          return { ...product, amount: action.payload.amount };
        }
        return product;
      });
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;
      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    case "total":
      return {
        ...state,
        total: Math.round(
          state.products.reduce(
            (acc: number, cur: Product) => acc + cur.salePrice * cur.amount,
            0
          )
        ),
      };
    case "discount": {
      const rawTotal = state.products.reduce(
        (acc: number, cur: Product) => acc + cur.salePrice * cur.amount,
        0
      );
      return {
        ...state,
        discount: action.payload,
        totalWithDiscount:
          action.payload > 0
            ? Math.round(rawTotal * (1 - action.payload / 100))
            : Math.round(rawTotal),
      };
    }
    case "sellerName":
      return {
        ...state,
        seller: action.payload,
      };
    case "entrega":
      return {
        ...state,
        entrega: action.payload,
      };
    case "typeDocument":
      return {
        ...state,
        typeDocument: action.payload,
      };
    case "billType":
      return {
        ...state,
        billType: action.payload,
      };
    case "ptoVenta":
      return { ...state, ptoVenta: action.payload };
    case "documentNumber": {
      return {
        ...state,
        documentNumber: action.payload,
      };
    }
    case "nroAsociado": {
      return {
        ...state,
        nroAsociado: action.payload,
      };
    }
    case "IVACondition": {
      return {
        ...state,
        IVACondition: action.payload,
      };
    }
    case "paidMethod": {
      return {
        ...state,
        paidMethod: action.payload,
      };
    }
    case "CAE": {
      console.log("Modificando CAE");
      return {
        ...state,
        CAE: { ...action.payload },
      };
    }
    case "date": {
      return {
        ...state,
        date: action.payload,
      };
    }
    case "setState": {
      state = action.payload;
      return {
        ...state,
        CAE: action.payload.CAE,
        IVACondition: action.payload.IVACondition,
        billType: action.payload.billType,
        documentNumber: action.payload.documentNumber,
        typeDocument: action.payload.typeDocument,
      };
    }
    case "restoreProducts": {
      const rawTotal = action.payload.reduce(
        (sum, product) => sum + product.salePrice * product.amount,
        0
      );
      const total = Math.round(rawTotal);
      return {
        ...state,
        products: action.payload,
        total,
        totalWithDiscount: state.discount > 0
          ? Math.round(rawTotal * (1 - state.discount / 100))
          : total,
      };
    }
    case "updateSalePrice": {
      const productExists = state.products.some(
        (product) => getBillRowId(product) === action.payload.id
      );
      if (!productExists) {
        return state;
      }

      const updatedProducts = state.products.map((product) => {
        if (getBillRowId(product) === action.payload.id) {
          return { ...product, salePrice: action.payload.salePrice };
        }
        return product;
      });
      const rawTotal = updatedProducts.reduce(
        (acc, cur) => acc + cur.salePrice * cur.amount, 0
      );
      const newTotal = Math.round(rawTotal);
      const newTotalWithDiscount = state.discount > 0
        ? Math.round(rawTotal * (1 - state.discount / 100))
        : newTotal;

      return {
        ...state,
        products: updatedProducts,
        total: newTotal,
        totalWithDiscount: newTotalWithDiscount,
      };
    }
    default:
      return state;
  }
};
