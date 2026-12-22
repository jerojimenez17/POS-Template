import { afterEach, describe, expect, it, vi } from "vitest";
import { exportToPDF } from "../PDFExport";

const { savePDF } = vi.hoisted(() => ({
  savePDF: vi.fn(),
}));

vi.mock("html2canvas", () => ({
  default: vi.fn().mockResolvedValue({
    height: 100,
    width: 100,
    toDataURL: () => "data:image/png;base64,receipt",
  }),
}));

vi.mock("jspdf", () => ({
  jsPDF: class {
    setDocumentProperties = vi.fn();
    addImage = vi.fn();
    output = vi.fn(() => new Blob());
    save = savePDF;
  },
}));

describe("exportToPDF", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports when a blocked print popup fell back to a PDF download", async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:receipt"),
    });
    vi.spyOn(window, "open").mockReturnValue(null);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    try {
      const result = await exportToPDF(document.createElement("div"), {
        filename: "Comprobante",
      });

      expect(result).toBe("downloaded");
      expect(savePDF).toHaveBeenCalledWith("Comprobante.pdf");
    } finally {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectURL,
      });
    }
  });
});
