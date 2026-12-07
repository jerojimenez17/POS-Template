/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ProductForm from "@/components/stock/product-form";

// Mock server actions
vi.mock("@/actions/categories", () => ({
  getCategories: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/actions/brands", () => ({
  getBrands: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/actions/subcategories", () => ({
  getSubcategories: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/actions/stock", () => ({
  getSuppliers: vi.fn().mockResolvedValue([]),
  updateProduct: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock("../actions/newProduct", () => ({
  newProduct: vi.fn().mockResolvedValue({ error: null }),
}));

// Mock Firebase storage
vi.mock("@/firebase/config", () => ({
  storage: {},
}));
vi.mock("firebase/storage", () => ({
  ref: vi.fn(),
  uploadBytes: vi.fn().mockResolvedValue({}),
  getDownloadURL: vi.fn().mockResolvedValue("https://example.com/image.jpg"),
  deleteObject: vi.fn().mockResolvedValue({}),
}));

// Mock CreateAttributeModal to render a simple identifiable element
vi.mock("@/components/stock/create-attribute-modal", () => ({
  default: ({ type }: { type: string }) => (
    <div data-testid={`create-attribute-${type}`}>+</div>
  ),
}));

// Mock next/dynamic for Scanner
vi.mock("next/dynamic", () => ({
  default: (fn: () => Promise<{ default: React.ComponentType }>) => {
    const Component = () => <div data-testid="mock-scanner" />;
    return Component;
  },
}));

describe("ProductForm - Select Group Layout", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("FormItem width classes", () => {
    it("lets category fields shrink without squeezing their create button", () => {
      const { container } = render(<ProductForm onClose={onClose} />);
      const formItem = container.querySelector(
        "[data-testid='create-attribute-category']",
      )?.parentElement?.previousElementSibling;
      expect(formItem).not.toBeNull();
      expect(formItem?.className).toContain("flex-1");
      expect(formItem?.className).toContain("min-w-0");
    });
  });

  describe("Form grid layout", () => {
    it("keeps a single column until the form container is wide enough for two", () => {
      const { container } = render(<ProductForm onClose={onClose} />);
      const form = container.querySelector("form");
      const formContainer = form?.parentElement;
      expect(form?.className).toContain("grid-cols-1");
      expect(form?.className).toContain("@xl/product-form:grid-cols-2");
      expect(form?.className).not.toContain("md:grid-cols-2");
      expect(formContainer?.className).toContain("@container/product-form");
    });
  });

  describe("CreateAttributeModal button alignment", () => {
    it("keeps all create-attribute buttons from shrinking beside their selects", () => {
      const { container } = render(<ProductForm onClose={onClose} />);
      const categoryBtn = container.querySelector(
        "[data-testid='create-attribute-category']",
      )?.parentElement;
      const subcategoryBtn = container.querySelector(
        "[data-testid='create-attribute-subcategory']",
      )?.parentElement;
      const brandBtn = container.querySelector(
        "[data-testid='create-attribute-brand']",
      )?.parentElement;
      const supplierBtn = container.querySelector(
        "[data-testid='create-attribute-supplier']",
      )?.parentElement;

      expect(categoryBtn?.className).toContain("shrink-0");
      expect(subcategoryBtn?.className).toContain("shrink-0");
      expect(brandBtn?.className).toContain("shrink-0");
      expect(supplierBtn?.className).toContain("shrink-0");
      expect(categoryBtn?.className).not.toContain("pt-1.5");
    });
  });

  it("allows the barcode input to flex without pushing its scanner button out", () => {
    render(<ProductForm onClose={onClose} />);
    expect(screen.getByPlaceholderText("Ej: 7790001234567").className).toContain("min-w-0");
  });

  describe("SelectTrigger styling consistency", () => {
    it("should render SelectElements for all 4 attribute groups", () => {
      render(<ProductForm onClose={onClose} />);

      expect(
        screen.getByRole("combobox", { name: /categoria/i }),
      ).toBeInTheDocument();
      // The subcategory select is disabled when no category is selected
      expect(
        screen.getByRole("combobox", { name: /subcategoría/i }),
      ).toBeDisabled();
      expect(
        screen.getByRole("combobox", { name: /marca/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("combobox", { name: /proveedor/i }),
      ).toBeInTheDocument();
    });
  });
});
