"use client";

import { useState } from "react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Trash2, Plus, RefreshCw } from "lucide-react";
import { formatLocalDate } from "@/utils/date";

interface OrderItem {
  id: string;
  productId?: string;
  description: string;
  code?: string | null;
  price: number;
  quantity: number;
  subTotal: number;
  addedAt: Date;
}

interface OrderItemsTableProps {
  items: OrderItem[];
  isEditable: boolean;
  onUpdateQuantity?: (itemId: string, quantity: number) => void;
  onUpdatePrice?: (itemId: string, price: number) => void;
  onRefreshPrice?: (itemId: string) => void;
  onRefreshAllPrices?: () => void;
  onRemoveItem?: (itemId: string) => void;
  onAddItem?: () => void;
}


const groupItemsByDate = (items: OrderItem[]): Map<string, OrderItem[]> => {
  const groups = new Map<string, OrderItem[]>();

  items.forEach((item) => {
    // Use local date key to avoid UTC midnight boundary issues in non-UTC timezones
    const d = new Date(item.addedAt);
    const dateKey = new Intl.DateTimeFormat("es-AR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const existing = groups.get(dateKey) || [];
    groups.set(dateKey, [...existing, item]);
  });

  return groups;
};

export default function OrderItemsTable({
  items,
  isEditable,
  onUpdateQuantity,
  onUpdatePrice,
  onRefreshPrice,
  onRefreshAllPrices,
  onRemoveItem,
  onAddItem,
}: OrderItemsTableProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const groupedItems = groupItemsByDate(items);
  const sortedDates = Array.from(groupedItems.keys()).sort((a, b) => 
    new Date(b).getTime() - new Date(a).getTime()
  );

  const handleQuantityChange = (itemId: string, value: string) => {
    const qty = parseFloat(value) || 0;
    setQuantities((prev) => ({ ...prev, [itemId]: qty }));
  };

  const handleQuantityBlur = (itemId: string, originalQuantity: number) => {
    const newQty = quantities[itemId];
    if (newQty !== undefined && newQty !== originalQuantity && onUpdateQuantity) {
      onUpdateQuantity(itemId, newQty);
    }
  };

  const getTotal = () => {
    return items.reduce((sum, item) => sum + item.subTotal, 0);
  };

  if (items.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No hay items en la orden
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {sortedDates.map((dateKey) => {
        const dateItems = groupedItems.get(dateKey) || [];
        const firstItem = dateItems[0];
        const displayDate = firstItem ? formatLocalDate(firstItem.addedAt) : "";

        return (
          <div key={dateKey} className="space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground">
              Agregado el {displayDate}
            </h3>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-3 text-sm font-medium">Producto</th>
                    <th className="text-right p-3 text-sm font-medium">Precio</th>
                    <th className="text-right p-3 text-sm font-medium">Cantidad</th>
                    <th className="text-right p-3 text-sm font-medium">Subtotal</th>
                    {isEditable && (
                      <th className="p-3 text-sm font-medium w-[50px]"></th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {dateItems.map((item: OrderItem) => (
                    <tr key={item.id} className="border-t">
                      <td className="p-3">
                        <div>{item.description}</div>
                        {item.code && (
                          <div className="text-xs text-muted-foreground">{item.code}</div>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {isEditable ? (
                          <div className="flex items-center justify-end gap-1">
                            <Input
                              type="number"
                              value={item.price}
                              onChange={(e) => {
                                if (onUpdatePrice) {
                                  onUpdatePrice(item.id, parseFloat(e.target.value) || 0);
                                }
                              }}
                              className="w-24 text-right"
                            />
                            {item.productId && onRefreshPrice && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 shrink-0"
                                title="Actualizar al precio actual del catálogo"
                                onClick={() => onRefreshPrice(item.id)}
                              >
                                <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span>${item.price.toLocaleString("es-AR")}</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {isEditable ? (
                          <Input
                            data-testid="quantity-input"
                            type="number"
                            value={quantities[item.id] ?? item.quantity}
                            onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                            onBlur={() => handleQuantityBlur(item.id, item.quantity)}
                            className="w-20 text-right"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="p-3 text-right font-medium">
                        <span>${item.subTotal.toLocaleString("es-AR")}</span>
                      </td>
                      {isEditable && (
                        <td className="p-3">
                          <Button
                            data-testid="remove-button"
                            variant="ghost"
                            size="icon"
                            onClick={() => onRemoveItem?.(item.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {isEditable && onAddItem && (
        <div className="flex gap-2">
          {onRefreshAllPrices && items.some((item) => item.productId) && (
            <Button variant="outline" onClick={onRefreshAllPrices} className="flex-1">
              <RefreshCw className="h-4 w-4 mr-2" />
              Actualizar precios
            </Button>
          )}
          <Button variant="outline" onClick={onAddItem} className={onRefreshAllPrices && items.some((item) => item.productId) ? "flex-1" : "w-full"}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar producto
          </Button>
        </div>
      )}

      <div className="flex justify-end p-4 bg-muted rounded-lg">
        <div className="text-right">
          <p className="text-sm text-muted-foreground">Total:</p>
          <p className="text-2xl font-bold">
            <span>${getTotal().toLocaleString("es-AR")}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
