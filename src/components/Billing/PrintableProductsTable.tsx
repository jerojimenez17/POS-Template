"use client";

import Product from "@/models/Product";
import { getBillRowId } from "@/utils/bill-row";
import DecimalInput from "./DecimalInput";
import InlineAmountInput from "./InlineAmountInput";
import PriceEditInput from "./PriceEditInput";

interface Props {
  products: Product[];
  onUpdateAmount: (rowId: string, amount: number) => void;
  onDelete: (product: Product) => void;
}

export default function PrintableProductsTable({ products, onUpdateAmount, onDelete }: Props) {
  return (
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 text-left text-sm font-medium text-gray-500 dark:text-gray-400 sticky top-0 z-10">
                <th className="px-4 py-3">Producto</th>
                <th className="px-4 py-3 text-center">Cantidad</th>
                <th className="px-4 py-3 text-right">Precio</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
                <th className="px-4 py-3 w-12 print:hidden"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr
                  key={getBillRowId(product)}
                  className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900 dark:text-gray-100">{product.description}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{product.code}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-2 print:hidden" style={{ touchAction: "manipulation" }}>
                      {["unidades", "unidad"].includes(product.unit.toLowerCase()) ? (
                        <>
                          <button
                            className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-gray-600 dark:text-gray-300"
                            onClick={() => onUpdateAmount(getBillRowId(product), Math.max(1, product.amount - 1))}
                            aria-label="Disminuir cantidad"
                          >
                            −
                          </button>
                          <InlineAmountInput
                            amount={product.amount}
                            productId={getBillRowId(product)}
                            updateAmount={onUpdateAmount}
                          />
                          <button
                            className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-gray-600 dark:text-gray-300"
                            onClick={() => onUpdateAmount(getBillRowId(product), product.amount + 1)}
                            aria-label="Aumentar cantidad"
                          >
                            +
                          </button>
                        </>
                      ) : (
                        <DecimalInput
                          initial={product.amount}
                          product={product}
                          updateAmount={onUpdateAmount}
                        />
                      )}
                    </div>
                    <div className="hidden print:block text-center font-medium tabular-nums">
                      {product.amount}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    <PriceEditInput
                      productId={getBillRowId(product)}
                      salePrice={product.salePrice}
                    />
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    ${Math.round(product.salePrice * product.amount).toLocaleString("es-AR", {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}
                  </td>
                  <td className="px-4 py-3 print:hidden">
                    <button
                      onClick={() => onDelete(product)}
                      className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500 transition-colors"
                      aria-label={`Eliminar ${product.description}`}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 6h18"/>
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-gray-400">
                    <div className="flex flex-col items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="opacity-50">
                        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
                        <path d="M3 6h18"/>
                        <path d="M16 10a4 4 0 0 1-8 0"/>
                      </svg>
                      <p>No hay productos agregados</p>
                      <p className="text-sm">Buscá un producto para comenzar</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
  );
}
