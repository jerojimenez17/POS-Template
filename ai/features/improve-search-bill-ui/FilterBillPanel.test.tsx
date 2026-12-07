import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { InputHTMLAttributes } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FiltersContext } from "@/context/FiltersContext/FiltersContext";
import type FiltersState from "@/models/FiltersState";
import FilterBillPanel from "@/components/Billing/FilterBillPanel";

interface DatePickerMockProps {
  className?: string;
  id?: string;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  onChange?: (value: string) => void;
  value?: Date;
}

const { getUniqueSellersMock } = vi.hoisted(() => ({
  getUniqueSellersMock: vi.fn(),
}));

vi.mock("@/actions/sales/unique-sellers", () => ({
  getUniqueSellersAction: getUniqueSellersMock,
}));

vi.mock("react-datetime", () => ({
  default: ({ inputProps, onChange, value }: DatePickerMockProps) => (
    <input
      {...inputProps}
      type="text"
      value={value?.toISOString().slice(0, 10) ?? ""}
      onChange={(event) => {
        inputProps?.onChange?.(event);
        onChange?.(event.currentTarget.value);
      }}
    />
  ),
}));

function makeFilters(): FiltersState {
  const field = { active: false, filter: "" };
  return {
    FacturaC: { ...field, active: true },
    Remito: { ...field },
    Debito: { ...field },
    UnPago: { ...field },
    Ahora3: { ...field },
    Ahora6: { ...field },
    Transferencia: { ...field },
    CuentaDNI: { ...field },
    Efectivo: { ...field },
    Seller: { ...field },
    startDate: { active: false, date: new Date("2026-01-01T00:00:00.000Z") },
    endDate: { active: false, date: new Date("2026-12-31T00:00:00.000Z") },
  };
}

const filterActions = {
  switchAhora3: vi.fn(),
  switchEfectivo: vi.fn(),
  switchAhora6: vi.fn(),
  switchDebito: vi.fn(),
  switchRemito: vi.fn(),
  switchCuentaDNI: vi.fn(),
  switchFacturaC: vi.fn(),
  switchTransferencia: vi.fn(),
  switchUnPago: vi.fn(),
  startDate: vi.fn(),
  disableSeller: vi.fn(),
  seller: vi.fn(),
  endDate: vi.fn(),
};

function renderPanel(filtersState = makeFilters()) {
  return render(
    <FiltersContext.Provider value={{ ...filterActions, filtersState }}>
      <FilterBillPanel />
    </FiltersContext.Provider>,
  );
}

describe("FilterBillPanel accessible controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUniqueSellersMock.mockReturnValue(new Promise<string[]>(() => {}));
  });

  it("visibly labels the seller selector", () => {
    renderPanel();

    expect(screen.getByLabelText(/vendedor/i)).toBeInTheDocument();
  });

  it("associates both visible date labels with their interactive inputs", () => {
    renderPanel();

    expect(screen.getByLabelText(/fecha desde/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/fecha hasta/i)).toBeInTheDocument();
  });

  it("exposes selected state on document and payment toggle buttons", () => {
    renderPanel();

    const toggles = [
      ["Facturas", "true"],
      ["Remitos", "false"],
      ["Efectivo", "false"],
      ["Debito", "false"],
      ["Un Pago", "false"],
      ["Ahora 3", "false"],
      ["Ahora 6", "false"],
      ["Cuenta DNI", "false"],
      ["Transferencia", "false"],
    ] as const;

    for (const [label, pressed] of toggles) {
      expect(screen.getByRole("button", { name: label })).toHaveAttribute(
        "aria-pressed",
        pressed,
      );
    }
  });

  it("uses blue focus and selected treatments for seller, date, and active filters", () => {
    renderPanel();

    const sellerSelect = screen.getByLabelText(/vendedor/i);
    const sellerFocusGroup = sellerSelect.parentElement;
    expect(sellerFocusGroup).not.toBeNull();
    expect(sellerFocusGroup?.className).toMatch(/blue/i);
    expect(sellerFocusGroup?.className).not.toMatch(/emerald/i);

    for (const label of [/fecha desde/i, /fecha hasta/i]) {
      const dateInput = screen.getByLabelText(label);
      const dateFocusGroup = dateInput.parentElement?.parentElement;
      expect(dateFocusGroup).not.toBeNull();
      expect(dateFocusGroup?.className).toMatch(/blue/i);
      expect(dateFocusGroup?.className).not.toMatch(/emerald/i);
    }

    const selectedInvoiceFilter = screen.getByRole("button", {
      name: "Facturas",
    });
    expect(selectedInvoiceFilter).toHaveAttribute("aria-pressed", "true");
    expect(selectedInvoiceFilter.className).toMatch(/blue/i);
    expect(selectedInvoiceFilter.className).not.toMatch(/emerald/i);
  });

  it("keeps every document and payment toggle operable by keyboard", async () => {
    const user = userEvent.setup();
    renderPanel();

    const toggles = [
      ["Facturas", filterActions.switchFacturaC],
      ["Remitos", filterActions.switchRemito],
      ["Efectivo", filterActions.switchEfectivo],
      ["Debito", filterActions.switchDebito],
      ["Un Pago", filterActions.switchUnPago],
      ["Ahora 3", filterActions.switchAhora3],
      ["Ahora 6", filterActions.switchAhora6],
      ["Cuenta DNI", filterActions.switchCuentaDNI],
      ["Transferencia", filterActions.switchTransferencia],
    ] as const;

    for (const [label, callback] of toggles) {
      screen.getByRole("button", { name: label }).focus();
      await user.keyboard("{Enter}");
      expect(callback).toHaveBeenCalledTimes(1);
    }
  });

  it("routes seller and date changes through the existing filter callbacks", async () => {
    getUniqueSellersMock.mockResolvedValue(["Ana"]);
    renderPanel();

    await screen.findByRole("option", { name: "Ana" });
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "Ana" },
    });
    fireEvent.change(screen.getByDisplayValue("2026-01-01"), {
      target: { value: "2026-03-04" },
    });
    fireEvent.change(screen.getByDisplayValue("2026-12-31"), {
      target: { value: "2026-03-28" },
    });

    expect(filterActions.seller).toHaveBeenCalledWith("Ana");
    expect(filterActions.startDate).toHaveBeenCalledOnce();
    expect(filterActions.endDate).toHaveBeenCalledOnce();
  });
});
