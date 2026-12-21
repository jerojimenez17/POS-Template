import React, { useContext } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import BillProvider from "@/context/BillProvider";
import { BillContext } from "@/context/BillContext";
import Product from "@/models/Product";

const DRAFT_STORAGE_KEY = "newBill:draft:v1:business-1:user-1";

const createProduct = () => {
  const product = new Product();
  product.id = "product-1";
  product.code = "CODE-1";
  product.description = "Draft Product";
  product.price = 125;
  product.salePrice = 150;
  product.amount = 2;
  product.unit = "unidades";
  return product;
};

const BillProviderProbe = () => {
  const { BillState, addItem, dispatch } = useContext(BillContext);

  return (
    <div>
      <p data-testid="product-count">{BillState.products.length}</p>
      <p data-testid="bill-total">{BillState.total}</p>
      {BillState.products.map((product) => (
        <p key={product.id}>{product.description}</p>
      ))}
      <button onClick={() => addItem(createProduct())}>Agregar producto</button>
      <button onClick={() => dispatch({ type: "removeAll", payload: null })}>
        Vaciar factura
      </button>
    </div>
  );
};

const renderBillProvider = () =>
  render(
    <BillProvider draftStorageKey={DRAFT_STORAGE_KEY}>
      <BillProviderProbe />
    </BillProvider>
  );

describe("BillProvider session draft", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("restores products from session storage after the provider remounts", async () => {
    const firstRender = renderBillProvider();

    fireEvent.click(screen.getByRole("button", { name: "Agregar producto" }));

    await waitFor(() => {
      expect(sessionStorage.getItem(DRAFT_STORAGE_KEY)).toContain('"product-1"');
    });

    firstRender.unmount();
    renderBillProvider();

    expect(await screen.findByText("Draft Product")).toBeTruthy();
    expect(screen.getByTestId("product-count").textContent).toBe("1");
    expect(screen.getByTestId("bill-total").textContent).toBe("300");
  });

  it("removes the saved draft when the bill is cleared", async () => {
    renderBillProvider();
    fireEvent.click(screen.getByRole("button", { name: "Agregar producto" }));

    await waitFor(() => {
      expect(sessionStorage.getItem(DRAFT_STORAGE_KEY)).not.toBeNull();
    });

    fireEvent.click(screen.getByRole("button", { name: "Vaciar factura" }));

    await waitFor(() => {
      expect(sessionStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    });
  });

  it("discards malformed saved drafts", async () => {
    sessionStorage.setItem(DRAFT_STORAGE_KEY, "not-valid-json");

    renderBillProvider();

    await waitFor(() => {
      expect(sessionStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    });
    expect(screen.getByTestId("product-count").textContent).toBe("0");
  });
});
