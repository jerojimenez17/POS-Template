import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BranchSelector } from "@/components/branches/BranchSelector";
import { useBranchContext } from "@/context/BranchContext";

vi.mock("@/context/BranchContext", () => ({ useBranchContext: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const branchContextBase = {
  featureEnabled: true,
  scope: "all" as const,
  selectedBranchId: null,
  selectedBranchName: null,
  branches: [{ id: "branch-a", name: "Centro" }],
  canSelect: true,
  isLoading: false,
  isChanging: false,
  refresh: vi.fn(),
  setActiveBranch: vi.fn(),
};

describe("branch selector", () => {
  beforeEach(() => vi.clearAllMocks());

  it("does not render new UI when branches are disabled", () => {
    vi.mocked(useBranchContext).mockReturnValue({
      ...branchContextBase,
      featureEnabled: false,
      scope: "legacy",
      branches: [],
      canSelect: false,
    });

    const { container } = render(<BranchSelector />);

    expect(container).toBeEmptyDOMElement();
  });

  it("exposes an accessible selector for an admin and a consolidated option", () => {
    vi.mocked(useBranchContext).mockReturnValue(branchContextBase);

    render(<BranchSelector />);

    expect(screen.getByRole("combobox", { name: "Sucursal activa" })).toBeInTheDocument();
    expect(screen.getByText("Sucursal")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Administrar sucursales" })).toHaveAttribute("href", "/admin/branches");
  });

  it("shows a fixed, non-editable branch for a seller", () => {
    vi.mocked(useBranchContext).mockReturnValue({
      ...branchContextBase,
      scope: "branch",
      selectedBranchId: "branch-a",
      selectedBranchName: "Centro",
      canSelect: false,
    });

    render(<BranchSelector />);

    expect(screen.getByLabelText("Sucursal asignada: Centro")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
