import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CashboxesManager } from "@/components/admin/cashboxes-manager";

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => routerMocks }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/actions/cashbox", () => ({
  createCashbox: vi.fn(),
  updateCashbox: vi.fn(),
  deleteCashbox: vi.fn(),
}));

const cashboxes = [
  {
    id: "cashbox-a",
    name: "Principal",
    total: 250,
    businessId: "business-a",
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    branchId: "branch-a",
    branch: { id: "branch-a", name: "Centro" },
  },
];

describe("CashboxesManager branch context", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps all-branch cashbox views read-only and labels branch ownership", () => {
    render(
      <CashboxesManager
        cashboxes={cashboxes}
        branchesEnabled
        selectedBranchId={null}
        selectedBranchName={null}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(/selecciona una sucursal/i);
    expect(screen.getByRole("button", { name: /nueva caja/i })).toBeDisabled();
    expect(screen.getByText("Sucursal")).toBeInTheDocument();
    expect(screen.getByText("Centro")).toBeInTheDocument();
  });

  it("enables management for the selected branch", () => {
    render(
      <CashboxesManager
        cashboxes={cashboxes}
        branchesEnabled
        selectedBranchId="branch-a"
        selectedBranchName="Centro"
      />,
    );

    expect(screen.getByRole("button", { name: /nueva caja/i })).toBeEnabled();
    expect(screen.getByText("Sucursal: Centro")).toBeInTheDocument();
  });
});
