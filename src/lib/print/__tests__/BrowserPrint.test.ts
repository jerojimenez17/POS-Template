import { afterEach, describe, expect, it, vi } from "vitest";
import { printThermalReceipt, type ThermalReceiptData } from "../BrowserPrint";

describe("printThermalReceipt", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reuses a print window opened from the initiating user action", async () => {
    const targetWindow = {
      closed: false,
      document: {
        open: vi.fn(),
        write: vi.fn(),
        close: vi.fn(),
      },
    } as unknown as Window;
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    const receipt: ThermalReceiptData = {
      businessName: "Comercio de prueba",
      date: new Date("2026-12-22T12:00:00"),
      documentType: "",
      billType: "Comprobante",
      paidMethod: "Efectivo",
      products: [],
      subtotal: 0,
      total: 0,
    };

    const printed = await printThermalReceipt(receipt, false, targetWindow);

    expect(printed).toBe(true);
    expect(targetWindow.document.write).toHaveBeenCalledWith(
      expect.stringContaining("Comercio de prueba"),
    );
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("does not retry a blocked popup after the user action has passed", async () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const receipt: ThermalReceiptData = {
      businessName: "Comercio de prueba",
      date: new Date("2026-12-22T12:00:00"),
      documentType: "",
      billType: "Comprobante",
      paidMethod: "Efectivo",
      products: [],
      subtotal: 0,
      total: 0,
    };

    const printed = await printThermalReceipt(receipt, false, null);

    expect(printed).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
  });
});
